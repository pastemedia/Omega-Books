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
    let dir, db, store;
    try {
      dir = app.isPackaged
        ? require("./storage.cjs")(path.dirname(process.execPath))
        : app.getPath("userData");
      db = new DatabaseSync(path.join(dir, "books.sqlite"));
      const signature = db
        .prepare("PRAGMA application_id")
        .get().application_id;
      if (
        (signature && signature !== 1330463298 && signature !== 1330463299) ||
        (!signature &&
          db
            .prepare(
              "select count(*) as n from sqlite_master where type='table'",
            )
            .get().n &&
          !db.prepare("select 1 from sqlite_master where name='books'").get())
      )
        throw Error("Not an Omega Books database");
      store = require("./store.cjs")(db, dir);

      db.exec(
        "CREATE TABLE IF NOT EXISTS users(company TEXT,name TEXT,salt TEXT,hash TEXT,role TEXT,PRIMARY KEY(company,name));CREATE TABLE IF NOT EXISTS log(company TEXT,at TEXT,user TEXT,action TEXT);CREATE INDEX IF NOT EXISTS company_log ON log(company);CREATE TABLE IF NOT EXISTS recovery(company TEXT PRIMARY KEY,salt TEXT,hash TEXT)",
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
    const get = () => store.read(id);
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
          const current = store.read(r.company);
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
    function log(action, actor = user) {
      db.prepare("insert into log values(?,?,?,?)").run(
        id,
        new Date().toISOString(),
        actor,
        action,
      );
    }
    function transaction(fn) {
      return store.atomic(() => {
        const result = fn();
        if (id) {
          if (
            db
              .prepare(
                `SELECT 1 FROM nic_requests n
            WHERE n.company=? AND n.draft=1 AND n.result IS NULL
              AND EXISTS (SELECT 1 FROM records r WHERE r.company=n.company
                AND r.section='docs' AND json_extract(r.data,'$.no')=n.number)
            LIMIT 1`,
              )
              .get(id)
          )
            throw Error("Sale number awaiting NIC reconciliation");
        }
        return result;
      });
    }
    let nicBusy = false;
    const nic = require("./nic-desk.cjs")({
      db,
      dialog,
      w,
      store,
      storage: require("electron").safeStorage,
      root: app.getPath("userData"),
      log,
      transaction,
      daily,
    });
    const actions = new Set([
      "fulfil",
      "jobs",
      "buying",
      "rewards",
      "shift",
      "finance",
      "order",
      "checkout",
      "save",
    ]);
    function perform(user, role, m, a, b, c) {
      const log = (action) => audit(action, user);
      if (m === "fulfil") {
        const old = get();
        if (old.rev !== a) throw Error("Reopen company to refresh orders");
        const data = fulfil(old, b, user, role);
        daily();
        transaction(() => {
          store.write(id, old, data);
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
          store.write(id, old, data);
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
          store.write(id, old, data);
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
          store.write(id, old, data);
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
          store.write(id, old, data);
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
          store.write(id, old, data);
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
          store.write(id, old, next);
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
      if (m === "checkout") {
        const old = get();
        if (a !== old.rev) throw Error("Stale data. Reopen company.");
        if (b.kind !== "Sale") throw Error("Expected sale");
        guardShift(old, user, "Sale");
        guardTable(old, b);
        const next = post(old, b);
        voucher(next.docs[0]);
        next.rev = old.rev + 1;
        daily();
        const saved = transaction(() => {
          const delta = store.checkout(id, old, next);
          log("Sale " + delta.doc.no);
          return delta;
        });
        if (hosting) {
          recent.push(saved);
          if (recent.length > 32) recent.shift();
        }
        return saved;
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
            a.items.some((i) => {
              if (old.items.some((o) => o.id === i.id)) return false;
              if (i.tracking || i.lots) return true;
              if (!i.locations) return false;
              const validSites = new Set(
                (old.distribution?.sites || []).map((s) => s.id),
              );
              let sumLoc = 0;
              for (const [siteId, qty] of Object.entries(i.locations)) {
                if (!validSites.has(siteId) || !Number.isFinite(qty) || qty < 0)
                  return true;
                sumLoc += qty;
              }
              return sumLoc > i.stock;
            })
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
          store.write(id, old, a);
          log(
            b === "Distribution"
              ? b + " " + c.type + " " + (c.item || c.name)
              : b + (types.includes(b) ? " " + a.docs[0].no : ""),
          );
        });
        return true;
      }
      throw Error("Unknown action");
    }
    const audit = log;
    const lan = require("./lan.cjs");
    let hosting,
      client,
      starting = false;
    const recent = [];
    function sync(rev, incremental = false) {
      const data = get();
      if (incremental && Number.isSafeInteger(rev) && rev < data.rev) {
        const changes = recent.filter((x) => x.rev > rev);
        if (
          changes.length === data.rev - rev &&
          changes.every((x, i) => x.rev === rev + i + 1)
        )
          return { changes };
      }
      return { data: data.rev === rev ? null : data, hosting: !!hosting };
    }
    const account = (name) =>
      db
        .prepare(
          "select * from users where company=? and name=? COLLATE NOCASE",
        )
        .get(id, String(name || "").trim());
    function authenticate(name, password) {
      const r = account(name);
      if (
        !hosting ||
        !["Cashier", "Manager"].includes(r?.role) ||
        !validPassword(r, password)
      )
        throw Error("Check staff username and password");
      log("LAN sign-in", r.name);
      return { user: r.name, role: r.role, hash: r.hash };
    }
    function execute(session, m, a, b, c) {
      const r = account(session.user);
      if (
        !hosting ||
        !r?.enabled ||
        r.hash !== session.hash ||
        r.role !== session.role
      )
        throw Object.assign(Error("Access changed. Sign in again."), {
          code: "REVOKED",
        });
      if (nicBusy && m !== "sync")
        throw Error("Host is processing NIC. Please wait.");
      if (m === "initial") return { data: get(), role: r.role, user: r.name };
      if (m === "sync") return sync(a, b);
      if (
        !actions.has(m) ||
        m === "finance" ||
        (m === "save" && b === "Settings")
      )
        throw Error("Host only");
      return perform(r.name, r.role, m, a, b, c);
    }
    function disconnect() {
      recent.length = 0;
      hosting?.stop();
      hosting = null;
      client?.close();
      client = null;
    }
    w.on("closed", disconnect);
    w.webContents.on("did-start-loading", disconnect);
    const localFailures = [];
    function generateRecovery(company) {
      const raw = crypto.randomBytes(12).toString("hex").toUpperCase();
      const formatted = raw.match(/.{1,4}/g).join("-");
      const salt = crypto.randomUUID();
      db.prepare(
        "insert into recovery(company,salt,hash) values(?,?,?) on conflict(company) do update set salt=excluded.salt,hash=excluded.hash",
      ).run(company, salt, crypto.scryptSync(raw, salt, 64).toString("hex"));
      return formatted;
    }
    ipcMain.handle("desk", async (e, m, a, b, c, d) => {
      if (e.senderFrame !== w.webContents.mainFrame) throw Error("Denied");
      if (nicBusy && m !== "nicStatus")
        throw Error("NIC request in progress. Please wait.");
      if (starting) throw Error("Connecting. Please wait.");
      if (["list", "open", "lanJoin"].includes(m)) disconnect();
      if (m === "lanJoin") {
        role = null;
        id = null;
        user = null;
        starting = true;
        try {
          client = await lan.connect(a, b, c);
          const initial = client.initial;
          delete client.initial;
          return initial;
        } finally {
          starting = false;
        }
      }
      if (client && !["display", "printers", "print", "pdf"].includes(m))
        return client.call(m, a, b, c);
      if (m === "recover") {
        const company = String(a || "").trim();
        const code = String(b || "")
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "");
        const newPw = String(c || "");
        if (!company || company === "Demo" || !code || newPw.length < 6)
          throw Error(
            "Enter company, recovery code, and at least six password characters",
          );
        const now = Date.now();
        while (localFailures.length && now - localFailures[0] > 60000)
          localFailures.shift();
        if (localFailures.length >= 5)
          throw Error("Too many attempts. Wait one minute.");
        const rec = db
          .prepare("select * from recovery where company=?")
          .get(company);
        const ok =
          rec &&
          crypto.timingSafeEqual(
            crypto.scryptSync(code, rec.salt, 64),
            Buffer.from(rec.hash, "hex"),
          );
        if (!ok) {
          localFailures.push(now);
          throw Error("Invalid recovery code");
        }
        const ownerRow = db
          .prepare("select name from users where company=? and role='Owner'")
          .get(company);
        if (!ownerRow) throw Error("Owner account not found");
        localFailures.length = 0;
        const prevId = id;
        id = company;
        let nextCode;
        try {
          transaction(() => {
            password(ownerRow.name, newPw);
            nextCode = generateRecovery(company);
            log("Owner password reset via recovery code", ownerRow.name);
          });
        } finally {
          id = prevId;
        }
        return { user: ownerRow.name, recoveryCode: nextCode };
      }
      if (m === "unlock") {
        if (!role || !id || id === "Demo") return true;
        const r = db
          .prepare(
            "select * from users where company=? and name=? COLLATE NOCASE",
          )
          .get(id, user);
        const now = Date.now();
        while (localFailures.length && now - localFailures[0] > 60000)
          localFailures.shift();
        if (localFailures.length >= 5)
          throw Error("Too many attempts. Wait one minute.");
        if (!validPassword(r, a)) {
          localFailures.push(now);
          log("Failed unlock attempt", user);
          throw Error("Incorrect password");
        }
        localFailures.length = 0;
        return true;
      }
      if (m.startsWith("nic")) {
        if (role !== "Owner" || id === "Demo")
          throw Error("NIC requires a signed-in business owner");
        if (m === "nicGenerate") nicBusy = true;
        try {
          return await nic(id, user, get(), m, a);
        } finally {
          if (m === "nicGenerate") nicBusy = false;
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
        user = String(b || "").trim();
        if (!id.trim() || id === "+" || (d && !get() && id.trim() !== id))
          throw Error("Company required");
        let recoveryCode;
        if (!get() && d) {
          transaction(() => {
            store.write(id, null, d);
            if (id !== "Demo") {
              add(user, c, "Owner");
              recoveryCode = generateRecovery(id);
            }
            log("Created");
          });
        }
        if (id === "Demo" && get()) role = "Owner";
        else {
          const now = Date.now();
          while (localFailures.length && now - localFailures[0] > 60000)
            localFailures.shift();
          if (localFailures.length >= 5)
            throw Error("Too many attempts. Wait one minute.");
          const r = db
            .prepare(
              "select * from users where company=? and name=? COLLATE NOCASE",
            )
            .get(id, user);
          if (!validPassword(r, c)) {
            localFailures.push(now);
            try {
              if (get()) log("Failed sign-in attempt", user || "unknown");
            } catch {}
            throw Error("Check your username and password");
          }
          localFailures.length = 0;
          user = r.name;
          role = r.role;
          log("Signed in");
        }
        return {
          data: get(),
          role,
          user,
          ...(recoveryCode ? { recoveryCode } : {}),
        };
      }
      if (!role && !client) throw Error("Sign in");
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
            ...(other ? { ...other.workArea, frame: false } : {}),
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
            if (screenWindow === win) {
              screenWindow = null;
              if (!w.isDestroyed()) w.webContents.send("displayClosed");
            }
          });
          await win.loadFile(path.join(__dirname, "customer.html"));
          if (screenWindow === win) {
            if (other) win.maximize();
            win.showInactive();
          }
        }
        if (screenWindow) screenWindow.webContents.send("bill", b);
        return !!screenWindow;
      }
      if (actions.has(m)) return perform(user, role, m, a, b, c);
      if (m === "sync") return sync(a, b);
      if (m === "lanStatus" && role === "Owner" && id !== "Demo")
        return {
          ips: lan.interfaces(),
          code: hosting?.code,
          clients: hosting ? hosting.clients() : 0,
        };
      if (m === "lanStart" && role === "Owner" && id !== "Demo") {
        if (hosting || starting) throw Error("LAN already active");
        starting = true;
        try {
          const server = await lan.host(a, authenticate, execute);
          try {
            log("Started LAN sharing");
          } catch (e) {
            server.stop();
            throw e;
          }
          hosting = server;
          return server.code;
        } finally {
          starting = false;
        }
      }
      if (m === "lanStop" && role === "Owner") {
        recent.length = 0;
        hosting?.stop();
        hosting = null;
        log("Stopped LAN sharing");
        return;
      }
      if (m === "restore" && hosting)
        throw Error("Stop LAN sharing before restoring");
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
      if (m === "backupNow") {
        const dest = folder(id);
        fs.mkdirSync(dest, { recursive: true });
        const now = Date.now();
        exportCompany(path.join(dest, "snapshot-" + now + ".json"), id, get());
        db.prepare(
          "insert into schedules values(?,0,?,'') on conflict(company) do update set last=excluded.last,error=''",
        ).run(id, now);
        log("Manual scheduled backup created");
        return {
          folder: dest,
          hours: 0,
          ...db.prepare("select * from schedules where company=?").get(id),
        };
      }
      if (m === "openFolder") {
        const dest = folder(id);
        fs.mkdirSync(dest, { recursive: true });
        await require("electron").shell.openPath(dest);
        return dest;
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
        const pendingNic = db
          .prepare(
            "select count(*) as n from nic_requests where company=? and result is null",
          )
          .get(id)?.n || 0;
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
              (pendingNic
                ? "\nWarning: " +
                  pendingNic +
                  " unresolved NIC request(s) exist locally. Reconcile on NIC portal before restoring."
                : "") +
              "\nA restorable JSON safety copy will be saved first.",
          }) !== 1
        )
          return;
        delete x.backupCompany;
        delete x.backupTime;
        const stamp = Date.now();
        const safetyFile = path.join(dir, "before-restore-" + stamp + ".json");
        exportCompany(safetyFile, id, get());
        backup(path.join(dir, "before-" + stamp + ".sqlite"));
        const old = get();
        x.rev = old.rev + 1;
        transaction(() => {
          store.write(id, old, x, true);
          log("Restored · safety copy " + path.basename(safetyFile));
        });
        return { data: x, safetyFile };
      }
      throw Error("Unavailable in Demo");
    });
    w.loadFile(path.join(__dirname, "index.html"));
  });
app.on("window-all-closed", () => app.quit());
