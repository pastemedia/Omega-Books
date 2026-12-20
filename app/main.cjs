const { post, types } = require("./logic.cjs");
const { app, BrowserWindow, ipcMain, dialog } = require("electron"),
  fs = require("fs"),
  path = require("path"),
  crypto = require("crypto"),
  { DatabaseSync } = require("node:sqlite");
if (!app.requestSingleInstanceLock()) app.quit();
else
  app.whenReady().then(() => {
    let dir, db;
    try {
      dir = app.isPackaged
        ? require("./storage.cjs")(path.dirname(process.execPath))
        : app.getPath("userData");
      db = new DatabaseSync(path.join(dir, "books.sqlite"));
      const signature = db
        .prepare("PRAGMA application_id")
        .get().application_id;
      if (
        (signature && signature !== 1330463298) ||
        (!signature &&
          db
            .prepare(
              "select count(*) as n from sqlite_master where type='table'",
            )
            .get().n &&
          !db.prepare("select 1 from sqlite_master where name='books'").get())
      )
        throw Error("Not an Omega Books database");
      db.exec("PRAGMA application_id=1330463298");

      db.exec(
        "CREATE TABLE IF NOT EXISTS books(id TEXT PRIMARY KEY,data TEXT);CREATE TABLE IF NOT EXISTS users(company TEXT,name TEXT,salt TEXT,hash TEXT,role TEXT,PRIMARY KEY(company,name));CREATE TABLE IF NOT EXISTS log(company TEXT,at TEXT,user TEXT,action TEXT)",
      );
    } catch (error) {
      dialog.showErrorBox(
        "Omega Books · Data unavailable",
        error.message +
          "\nReconnect the data drive or run Setup and select the original data folder.",
      );
      app.quit();
      return;
    }
    const w = new BrowserWindow({
      icon: path.join(__dirname, "omega.ico"),
      width: 1460,
      height: 930,
      minWidth: 1020,
      minHeight: 690,
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        sandbox: true,
      },
    });
    w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    w.webContents.on("will-navigate", (e) => e.preventDefault());
    app.on("second-instance", () => w.focus());
    let id, user, role;
    const get = () =>
      JSON.parse(
        db.prepare("select data from books where id=?").get(id)?.data || "null",
      );
    function backup(file) {
      db.prepare("vacuum into ?").run(file);
    }
    function daily() {
      const file = path.join(
        dir,
        "daily-" + new Date().toISOString().slice(0, 10) + ".sqlite",
      );
      if (!fs.existsSync(file)) backup(file);
      for (const name of fs
        .readdirSync(dir)
        .filter((n) => /^daily-\d{4}-\d\d-\d\d\.sqlite$/.test(n))
        .sort()
        .slice(0, -14))
        fs.unlinkSync(path.join(dir, name));
    }
    function add(name, pw, level) {
      if (
        !name ||
        pw.length < 6 ||
        !["Owner", "Cashier", "Manager"].includes(level)
      )
        throw Error("Enter a name and at least six password characters");
      const salt = crypto.randomUUID();
      db.prepare("insert into users values(?,?,?,?,?)").run(
        id,
        name,
        salt,
        crypto.scryptSync(pw, salt, 64).toString("hex"),
        level,
      );
    }
    function log(action) {
      db.prepare("insert into log values(?,?,?,?)").run(
        id,
        new Date().toISOString(),
        user,
        action,
      );
    }
    function transaction(fn) {
      db.exec("begin immediate");
      try {
        fn();
        db.exec("commit");
      } catch (e) {
        db.exec("rollback");
        throw e;
      }
    }
    ipcMain.handle("desk", async (e, m, a, b, c, d) => {
      if (e.senderFrame !== w.webContents.mainFrame) throw Error("Denied");
      if (m === "list") {
        role = null;
        return db
          .prepare("select id from books")
          .all()
          .map((r) => r.id);
      }
      if (m === "open") {
        role = null;
        id = a;
        user = b;
        if (!id.trim()) throw Error("Company required");
        if (!get() && d) {
          transaction(() => {
            db.prepare("insert into books values(?,?)").run(
              id,
              JSON.stringify(d),
            );
            if (id !== "Demo") add(b, c, "Owner");
            log("Created");
          });
        }
        if (id === "Demo" && get()) role = "Owner";
        else {
          const r = db
            .prepare("select * from users where company=? and name=?")
            .get(id, b);
          if (!r || crypto.scryptSync(c, r.salt, 64).toString("hex") !== r.hash)
            throw Error("Check your username and password");
          role = r.role;
        }
        return { data: get(), role, user };
      }
      if (!role) throw Error("Sign in");
      if (m === "save") {
        const old = get();
        if (
          a.rev !== old.rev + 1 ||
          !Array.isArray(a.docs) ||
          !Array.isArray(a.items)
        )
          throw Error("Stale data. Reopen company.");
        if (
          role !== "Owner" &&
          JSON.stringify(a.settings) !== JSON.stringify(old.settings)
        )
          throw Error("Owner only");
        const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
        if (
          role === "Cashier" &&
          !["Sale", "Hold", "Quotation", "KOT"].includes(b)
        )
          throw Error("Cashier restriction");
        if (
          (b !== "Settings" && !same(a.settings, old.settings)) ||
          (b !== "Party" && !same(a.parties, old.parties))
        )
          throw Error("Unexpected edits");
        if (types.includes(b)) {
          const doc = a.docs[0];
          if (doc.kind !== b || !same(a.docs.slice(1), old.docs))
            throw Error("History cannot be edited");
          const checked = post(old, { ...doc, paid: doc.paid / 100 });
          if (
            !same(checked.items, a.items) ||
            [
              "no",
              "total",
              "tax",
              "net",
              "cgst",
              "sgst",
              "igst",
              "movements",
              "person",
              "settings",
            ].some((k) => !same(checked.docs[0][k], doc[k]))
          )
            throw Error("Document mismatch");
        } else if (
          !["Settings", "Inventory", "Hold", "Party"].includes(b) ||
          !same(a.docs, old.docs) ||
          (b !== "Inventory" && !same(a.items, old.items))
        )
          throw Error("Unexpected changes");
        daily();
        transaction(() => {
          db.prepare("update books set data=? where id=?").run(
            JSON.stringify(a),
            id,
          );
          log(b + (types.includes(b) ? " " + a.docs[0].no : ""));
        });
        return true;
      }
      if (m === "printers")
        return (await w.webContents.getPrintersAsync()).map((p) => p.name);
      if (m === "print")
        return new Promise((resolve, reject) =>
          w.webContents.print(
            { silent: !!a, deviceName: a || "", printBackground: true },
            (ok, msg) => (ok ? resolve(true) : reject(Error(msg))),
          ),
        );
      if (m === "pdf") {
        let f = dialog.showSaveDialogSync(w, { defaultPath: "Invoice.pdf" });
        if (f)
          fs.writeFileSync(
            f,
            await w.webContents.printToPDF({
              preferCSSPageSize: true,
              printBackground: true,
            }),
          );
        return;
      }
      if (role !== "Owner") throw Error("Owner only");
      if (m === "location") return dir;
      if (m === "staff" && id !== "Demo") {
        add(a, b, c);
        log("Added " + a);
        return;
      }
      if (m === "log")
        return db
          .prepare(
            "select * from log where company=? order by rowid desc limit 300",
          )
          .all(id);
      if (m === "backup") {
        let file = dialog.showSaveDialogSync(w, {
          defaultPath: id + "-" + Date.now() + ".json",
        });
        if (file) fs.writeFileSync(file, JSON.stringify(get()));
        return !!file;
      }
      if (m === "restore") {
        let file = dialog.showOpenDialogSync(w, {
          properties: ["openFile"],
          filters: [{ name: "Omega Books", extensions: ["json"] }],
        })?.[0];
        if (!file) return;
        const x = JSON.parse(fs.readFileSync(file, "utf8"));
        if (
          !x.settings?.name ||
          !["items", "docs", "parties", "held"].every((k) =>
            Array.isArray(x[k]),
          ) ||
          x.settings.name !== get().settings.name
        )
          throw Error("Select a matching company backup");
        backup(path.join(dir, "before-" + Date.now() + ".sqlite"));
        x.rev = get().rev + 1;
        transaction(() => {
          db.prepare("update books set data=? where id=?").run(
            JSON.stringify(x),
            id,
          );
          log("Restored");
        });
        return x;
      }
      throw Error("Unavailable in Demo");
    });
    w.loadFile(path.join(__dirname, "index.html"));
  });
app.on("window-all-closed", () => app.quit());
