const {
  post,
  shiftAction,
  rewardAction,
  buyingAction,
  jobAction,
  fulfil,
  guardShift,
  distribute,
  types,
  orderAction,
  guardTable,
  financeAction,
  bankAction,
  validateFinance,
  voucher,
} = require("./logic.cjs");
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
      if (
        !db
          .prepare("pragma table_info(users)")
          .all()
          .some((c) => c.name === "enabled")
      )
        db.exec(
          "ALTER TABLE users ADD COLUMN enabled INTEGER NOT NULL DEFAULT 1",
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
    let id, user, role, screenWindow;
    function endDisplay() {
      if (screenWindow && !screenWindow.isDestroyed()) screenWindow.destroy();
      screenWindow = null;
    }
    w.on("closed", endDisplay);
    w.webContents.on("render-process-gone", endDisplay);
    w.webContents.on("did-start-loading", endDisplay);
    const get = () =>
      JSON.parse(
        db.prepare("select data from books where id=?").get(id)?.data || "null",
      );
    function backup(file) {
      db.prepare("vacuum into ?").run(file);
    }

    const digest = (value) =>
      crypto.createHash("sha256").update(value).digest("hex");
    function inspect(file, company, current) {
      const x = JSON.parse(fs.readFileSync(file, "utf8"));
      const { backupDigest, ...payload } = x;
      if (
        backupDigest !== undefined &&
        digest(JSON.stringify(payload)) !== backupDigest
      )
        throw Error("Backup checksum mismatch");
      if (
        !x.settings?.name ||
        !["items", "docs", "parties", "held"].every((k) =>
          Array.isArray(x[k]),
        ) ||
        (x.backupCompany !== undefined
          ? x.backupCompany !== company
          : x.settings.name !== current.settings.name) ||
        x.items.some(
          (i) =>
            !i?.id ||
            !i.name ||
            !Number.isFinite(i.stock) ||
            !Number.isSafeInteger(i.price),
        ) ||
        x.parties.some((p) => !p?.id || !p.name) ||
        x.docs.some(
          (d) =>
            !d?.id ||
            !d.no ||
            !d.settings ||
            !Number.isSafeInteger(d.total) ||
            !Array.isArray(d.lines),
        ) ||
        x.held.some((h) => !h?.id || !Array.isArray(h.lines)) ||
        ["items", "docs", "held", "parties"].some(
          (k) => new Set(x[k].map((r) => r.id)).size !== x[k].length,
        ) ||
        new Set(x.docs.map((d) => d.no)).size !== x.docs.length
      )
        throw Error("Select a matching company backup");

      validateFinance(x);
      return x;
    }
    function exportCompany(file, company, current) {
      const payload = {
        ...current,
        backupCompany: company,
        backupTime: new Date().toISOString(),
      };
      const content = JSON.stringify({
        ...payload,
        backupDigest: digest(JSON.stringify(payload)),
      });
      const tmp = file + "." + crypto.randomUUID() + ".tmp";
      try {
        fs.writeFileSync(tmp, content, { flag: "wx", flush: true });
        inspect(tmp, company, current);
        fs.renameSync(tmp, file);
      } finally {
        fs.rmSync(tmp, { force: true });
      }
    }
    db.exec(
      "create table if not exists schedules(company text primary key,hours integer,last integer,error text)",
    );
    const folder = (company) =>
      path.join(dir, "Scheduled", digest(company).slice(0, 16));
    function scheduled() {
      for (const r of db
        .prepare("select * from schedules where hours>0")
        .all()) {
        const now = Date.now();
        if (r.last && now - r.last < r.hours * 3600000) continue;
        try {
          const dest = folder(r.company);
          fs.mkdirSync(dest, { recursive: true });
          const current = JSON.parse(
            db.prepare("select data from books where id=?").get(r.company).data,
          );
          exportCompany(
            path.join(dest, "snapshot-" + now + ".json"),
            r.company,
            current,
          );
          for (const name of fs
            .readdirSync(dest)
            .filter((n) => /^snapshot-[0-9]{13}\.json$/.test(n))
            .sort()
            .slice(0, -14))
            fs.unlinkSync(path.join(dest, name));
          db.prepare(
            "update schedules set last=?,error='' where company=?",
          ).run(now, r.company);
        } catch (e) {
          db.prepare("update schedules set error=? where company=?").run(
            e.message,
            r.company,
          );
        }
      }
    }
    scheduled();
    setInterval(scheduled, 60000).unref();
    function daily() {
      const file = path.join(
        dir,
        "daily-" + new Date().toISOString().slice(0, 10) + ".sqlite",
      );
      if (!fs.existsSync(file)) {
        const tmp = file + "." + crypto.randomUUID() + ".tmp";
        backup(tmp);
        fs.renameSync(tmp, file);
      }
      for (const name of fs
        .readdirSync(dir)
        .filter((n) => /^daily-\d{4}-\d\d-\d\d\.sqlite$/.test(n))
        .sort()
        .slice(0, -14))
        fs.unlinkSync(path.join(dir, name));
    }
    function add(name, pw, level) {
      if (
        !name?.trim() ||
        name !== name.trim() ||
        !pw ||
        pw.length < 6 ||
        !["Owner", "Cashier", "Manager"].includes(level)
      )
        throw Error("Enter a name and at least six password characters");
      const salt = crypto.randomUUID();
      db.prepare(
        "insert into users(company,name,salt,hash,role) values(?,?,?,?,?)",
      ).run(
        id,
        name,
        salt,
        crypto.scryptSync(pw, salt, 64).toString("hex"),
        level,
      );
    }
    function password(name, pw) {
      if (typeof pw !== "string" || pw.length < 6)
        throw Error("Use at least six password characters");
      const salt = crypto.randomUUID();
      db.prepare(
        "UPDATE users SET salt=?,hash=? WHERE company=? AND name=?",
      ).run(salt, crypto.scryptSync(pw, salt, 64).toString("hex"), id, name);
    }
    function validPassword(record, pw) {
      return (
        !!record?.enabled &&
        typeof pw === "string" &&
        crypto.timingSafeEqual(
          crypto.scryptSync(pw, record.salt, 64),
          Buffer.from(record.hash, "hex"),
        )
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
        if (id) {
          const reserved = db
            .prepare(
              "select number from nic_requests where company=? and draft=1 and result is null",
            )
            .all(id);
          if (
            reserved.length &&
            get()?.docs.some((d) => reserved.some((r) => r.number === d.no))
          )
            throw Error("Sale number awaiting NIC reconciliation");
        }
        db.exec("commit");
      } catch (e) {
        db.exec("rollback");
        throw e;
      }
    }
    let nicBusy = false;
    const nic = require("./nic-desk.cjs")({
      db,
      dialog,
      w,
      storage: require("electron").safeStorage,
      root: app.getPath("userData"),
      log,
      transaction,
      daily,
    });
    ipcMain.handle("desk", async (e, m, a, b, c, d) => {
      if (e.senderFrame !== w.webContents.mainFrame) throw Error("Denied");
      if (nicBusy) throw Error("NIC request in progress. Please wait.");
      if (m.startsWith("nic")) {
        if (role !== "Owner" || id === "Demo")
          throw Error("NIC requires a signed-in business owner");
        nicBusy = true;
        try {
          return await nic(id, user, get(), m, a);
        } finally {
          nicBusy = false;
        }
      }
      if (m === "list" || m === "open") endDisplay();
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
        if (!id.trim() || id === "+" || (d && !get() && id.trim() !== id))
          throw Error("Company required");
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
          if (!validPassword(r, c))
            throw Error("Check your username and password");
          role = r.role;
          log("Signed in");
        }
        return { data: get(), role, user };
      }
      if (!role) throw Error("Sign in");
      if (m === "display") {
        if (a === "off") {
          endDisplay();
          return false;
        }
        if (a === "on" && !screenWindow) {
          const { screen } = require("electron");
          const other = screen
            .getAllDisplays()
            .find((d) => d.id !== screen.getDisplayMatching(w.getBounds()).id);
          const win = new BrowserWindow({
            width: 840,
            height: 640,
            ...(other ? other.workArea : {}),
            autoHideMenuBar: true,
            show: false,
            webPreferences: {
              preload: path.join(__dirname, "customer.cjs"),
              sandbox: true,
              contextIsolation: true,
            },
          });
          screenWindow = win;
          win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
          win.webContents.on("will-navigate", (e) => e.preventDefault());
          win.on("closed", () => {
            if (screenWindow === win) screenWindow = null;
          });
          await win.loadFile(path.join(__dirname, "customer.html"));
          if (screenWindow === win) win.showInactive();
        }
        if (screenWindow) screenWindow.webContents.send("bill", b);
        return !!screenWindow;
      }
      if (m === "fulfil") {
        const old = get();
        if (old.rev !== a) throw Error("Reopen company to refresh orders");
        const data = fulfil(old, b, user, role);
        daily();
        transaction(() => {
          db.prepare("update books set data=? where id=?").run(
            JSON.stringify(data),
            id,
          );
          log("Fulfilment · " + b.type + " · " + b.id);
        });
        return data;
      }
      if (m === "jobs") {
        const old = get();
        if (old.rev !== a) throw Error("Reopen company to refresh production");
        const data = jobAction(old, b, user, role);
        daily();
        transaction(() => {
          db.prepare("update books set data=? where id=?").run(
            JSON.stringify(data),
            id,
          );
          log("Production · " + b.type + " · " + (b.id || b.item));
        });
        return data;
      }
      if (m === "buying") {
        const old = get();
        if (old.rev !== a) throw Error("Reopen company to refresh orders");
        const data = buyingAction(old, b, user, role);
        daily();
        transaction(() => {
          db.prepare("update books set data=? where id=?").run(
            JSON.stringify(data),
            id,
          );
          log("Procurement · " + b.type + " · " + (b.id || b.item));
        });
        return data;
      }
      if (m === "rewards") {
        if (role === "Cashier") throw Error("Manager or owner required");
        const old = get();
        if (old.rev !== a) throw Error("Reopen the company to refresh rewards");
        const data = rewardAction(old, b, user);
        daily();
        transaction(() => {
          db.prepare("update books set data=? where id=?").run(
            JSON.stringify(data),
            id,
          );
          log("Rewards · " + b.type + " · " + (b.party || b.code));
        });
        return data;
      }
      if (m === "shift") {
        const old = get();
        if (old.rev !== a) throw Error("Stale shift. Reopen company.");
        const data = shiftAction(old, b, user, role);
        daily();
        transaction(() => {
          db.prepare("update books set data=? where id=?").run(
            JSON.stringify(data),
            id,
          );
          log(
            "Shift " +
              data.shifts[0].no +
              " · " +
              b.type +
              " · " +
              b.amount / 100,
          );
        });
        return data;
      }
      if (m === "finance") {
        if (role !== "Owner") throw Error("Owner only");
        const old = get();
        if (old.rev !== a)
          throw Error("Reopen the company to refresh accounts");
        const { data, audit } = (
          b.type === "bank" ? bankAction : financeAction
        )(old, b, user);
        daily();
        transaction(() => {
          db.prepare("update books set data=? where id=?").run(
            JSON.stringify(data),
            id,
          );
          log(audit);
        });
        return data;
      }
      if (m === "order") {
        const old = get();
        if (old.rev !== a)
          throw Error("Reopen the company to refresh this order");
        if (b.type === "split") guardShift(old, user, "Sale");
        const next = orderAction(old, {
          ...b,
          id: crypto.randomUUID(),
          now: Date.now(),
        });
        next.rev = old.rev + 1;
        daily();
        transaction(() => {
          db.prepare("update books set data=? where id=?").run(
            JSON.stringify(next),
            id,
          );
          log(
            [
              b.type,
              b.order.table,
              b.to,
              b.stage,
              b.reason,
              next.docs.length > old.docs.length ? next.docs[0].no : null,
            ]
              .filter(Boolean)
              .join(" · "),
          );
        });
        return next;
      }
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
        if (!same(old.fulfilment, a.fulfilment))
          throw Error("Use fulfilment controls");
        if (!same(old.jobs, a.jobs)) throw Error("Use production controls");
        if (!same(old.buying, a.buying))
          throw Error("Use procurement controls");
        if (!same(a.rewards, old.rewards)) throw Error("Use rewards controls");
        if (!same(a.shifts, old.shifts)) throw Error("Use drawer controls");
        guardShift(old, user, b);
        if (b === "Distribution") {
          if (role === "Cashier") throw Error("Cashier restriction");
          const expected = distribute(old, c);
          if (!same({ ...expected, rev: a.rev }, a))
            throw Error("Warehouse mismatch");
        } else if (!same(old.distribution, a.distribution))
          throw Error("Unexpected warehouse edits");
        if (b === "Inventory") {
          const byId = new Map(a.items.map((i) => [i.id, i]));
          if (
            byId.size !== a.items.length ||
            old.items.some(
              (i) =>
                !same(i.lots, byId.get(i.id)?.lots) ||
                i.tracking !== byId.get(i.id)?.tracking ||
                !same(i.locations, byId.get(i.id)?.locations) ||
                ((i.locations || i.tracking) &&
                  (byId.get(i.id)?.stock !== i.stock ||
                    byId.get(i.id)?.service !== i.service)),
            ) ||
            a.items.some(
              (i) =>
                (i.locations || i.tracking || i.lots) &&
                !old.items.some((o) => o.id === i.id),
            )
          )
            throw Error("Use stock movements to change warehouse balances");
        }
        if (!same(old.finance, a.finance))
          throw Error("Use accounting actions to update the ledger");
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
          if (b === "Sale") guardTable(old, doc);
          voucher(doc);
          const checked = post(old, {
            ...doc,
            paid: (doc.paid - (doc.reward?.gift || 0)) / 100,
          });
          if (
            !same(checked.items, a.items) ||
            [
              "no",
              "total",
              "reward",
              "discount",
              "tax",
              "net",
              "cgst",
              "sgst",
              "igst",
              "movements",
              "allocations",
              "lines",
              "paid",
              "person",
              "settings",
            ].some((k) => !same(checked.docs[0][k], doc[k]))
          )
            throw Error("Document mismatch");
        } else if (
          !["Distribution", "Settings", "Inventory", "Hold", "Party"].includes(
            b,
          ) ||
          (b !== "Distribution" && !same(a.docs, old.docs)) ||
          (b !== "Distribution" &&
            b !== "Inventory" &&
            !same(a.items, old.items))
        )
          throw Error("Unexpected changes");
        if (b === "Hold" && a.held[0]) guardTable(old, a.held[0]);
        daily();
        transaction(() => {
          db.prepare("update books set data=? where id=?").run(
            JSON.stringify(a),
            id,
          );
          log(
            b === "Distribution"
              ? b + " " + c.type + " " + (c.item || c.name)
              : b + (types.includes(b) ? " " + a.docs[0].no : ""),
          );
        });
        return true;
      }
      if (m === "printers")
        return (await w.webContents.getPrintersAsync()).map((p) => p.name);
      if (m === "print") {
        if (
          !Number.isInteger(b?.copies) ||
          b.copies < 1 ||
          b.copies > 5 ||
          ![58, 80, 148, 210, 297].includes(b.width) ||
          !Number.isFinite(b.height) ||
          b.height < 10 ||
          b.height > 3000
        )
          throw Error("Invalid print settings");
        const landscape = b.width > 80 && b.width > b.height;
        const pageSize = {
          width: (landscape ? b.height : b.width) * 1000,
          height: (landscape ? b.width : b.height) * 1000,
        };
        return new Promise((resolve, reject) =>
          w.webContents.print(
            {
              silent: !!a,
              deviceName: a || "",
              printBackground: true,
              copies: b.copies,
              landscape,
              pageSize,
              margins: { marginType: "none" },
            },
            (ok, msg) => (ok ? resolve(true) : reject(Error(msg))),
          ),
        );
      }
      if (m === "pdf") {
        let f = dialog.showSaveDialogSync(w, {
          defaultPath:
            String(b?.name || "Invoice").replace(/[^a-zA-Z0-9_-]/g, "-") +
            ".pdf",
          filters: [{ name: "PDF", extensions: ["pdf"] }],
        });
        if (f && !f.toLowerCase().endsWith(".pdf")) f += ".pdf";
        if (f) {
          const pdf = await w.webContents.printToPDF({
            preferCSSPageSize: true,
            printBackground: true,
          });
          const tmp = f + "." + crypto.randomUUID() + ".tmp";
          try {
            fs.writeFileSync(tmp, pdf, { flag: "wx", flush: true });
            fs.renameSync(tmp, f);
          } finally {
            fs.rmSync(tmp, { force: true });
          }
        }
        return;
      }
      if (m === "password" && id !== "Demo") {
        const record = db
          .prepare("SELECT * FROM users WHERE company=? AND name=?")
          .get(id, user);
        if (!validPassword(record, a))
          throw Error("Incorrect current password");
        transaction(() => {
          password(user, b);
          log("Changed own password");
        });
        return;
      }
      if (role !== "Owner") throw Error("Owner only");
      if (m === "location") return dir;
      if (m === "members" && id !== "Demo")
        return db
          .prepare(
            "SELECT name,role,enabled FROM users WHERE company=? ORDER BY name COLLATE NOCASE",
          )
          .all(id);
      if (m === "access" && id !== "Demo") {
        const row = db
          .prepare("SELECT role FROM users WHERE company=? AND name=?")
          .get(id, a);
        if (
          !row ||
          row.role === "Owner" ||
          !["Cashier", "Manager"].includes(b) ||
          typeof c !== "boolean"
        )
          throw Error("Choose a staff account and role");
        transaction(() => {
          db.prepare(
            "UPDATE users SET enabled=?,role=? WHERE company=? AND name=?",
          ).run(+c, b, id, a);
          if (d) password(a, d);
          log(
            "Updated " +
              a +
              " · " +
              b +
              " · " +
              (c ? "enabled" : "disabled") +
              (d ? " · password reset" : ""),
          );
        });
        return;
      }
      if (m === "staff" && id !== "Demo") {
        if (!["Manager", "Cashier"].includes(c))
          throw Error("Select Cashier or Manager");
        if (
          db
            .prepare(
              "SELECT 1 FROM users WHERE company=? AND name=? COLLATE NOCASE",
            )
            .get(id, a)
        )
          throw Error("Username already exists");
        transaction(() => {
          add(a, b, c);
          log("Added " + a + " · " + c);
        });
        return;
      }
      if (m === "log")
        return db
          .prepare(
            "select * from log where company=? order by rowid desc limit 300",
          )
          .all(id);

      if (m === "schedule") {
        if (a !== undefined) {
          if (![0, 1, 6, 24, 168].includes(a)) throw Error("Invalid interval");
          db.prepare(
            "insert into schedules values(?,?,0,'') on conflict(company) do update set hours=excluded.hours,last=0,error=''",
          ).run(id, a);
          log("Backup interval in hours · " + a);
          scheduled();
        }
        return {
          folder: folder(id),
          hours: 0,
          ...db.prepare("select * from schedules where company=?").get(id),
        };
      }
      if (m === "backup") {
        let file = dialog.showSaveDialogSync(w, {
          defaultPath: id + "-" + Date.now() + ".json",
        });
        if (file) {
          if (!file.toLowerCase().endsWith(".json")) file += ".json";
          exportCompany(file, id, get());
          log("Exported company backup");
        }
        return !!file;
      }
      if (m === "restore" || m === "verify") {
        let file = dialog.showOpenDialogSync(w, {
          properties: ["openFile"],
          filters: [{ name: "Omega Books", extensions: ["json"] }],
        })?.[0];
        if (!file) return;
        const x = inspect(file, id, get());
        if (m === "verify")
          return {
            name: x.settings.name,
            time: x.backupTime,
            checked: !!x.backupDigest,
            items: x.items.length,
            parties: x.parties.length,
            documents: x.docs.length,
          };
        delete x.backupDigest;
        if (
          dialog.showMessageBoxSync(w, {
            type: "warning",
            buttons: ["Cancel", "Restore"],
            defaultId: 0,
            cancelId: 0,
            message: "Replace " + id + " with this backup?",
            detail:
              x.docs.length +
              " documents · " +
              x.items.length +
              " items · " +
              x.parties.length +
              " parties" +
              (x.backupTime ? "\n" + x.backupTime : "") +
              "\nA safety copy will be saved first.",
          }) !== 1
        )
          return;
        delete x.backupCompany;
        delete x.backupTime;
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
