const path = require("node:path");
const { isDeepStrictEqual } = require("node:util");
const sections = ["docs", "items", "parties", "held"];
const key = (row) => {
  if (
    !row ||
    !(
      (typeof row.id === "string" && row.id.length) ||
      Number.isSafeInteger(row.id)
    )
  )
    throw Error("Missing record ID");
  return JSON.stringify(row.id);
};
function header(data) {
  const root = { ...data };
  for (const field of sections) {
    if (!Array.isArray(data[field]))
      throw Error("Invalid company register " + field);
    root[field] = [];
  }
  if (!Number.isSafeInteger(data.rev) || data.rev < 0)
    throw Error("Invalid company revision");
  delete root.rev;
  return JSON.stringify(root);
}
module.exports = function openStore(db, dir) {
  db.exec(
    "PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL",
  );
  const signature = db.prepare("pragma application_id").get().application_id;
  const version = db.prepare("pragma user_version").get().user_version;
  if (
    ![0, 1330463298, 1330463299].includes(signature) ||
    version !== (signature === 1330463299 ? 1 : 0)
  )
    throw Error("Unsupported database version");
  const upgrade = signature !== 1330463299;
  const legacy = db
    .prepare("select 1 from sqlite_master where name='books'")
    .get();
  if (upgrade && legacy)
    db.prepare("vacuum into ?").run(
      path.join(dir, "before-upgrade-" + Date.now() + ".sqlite"),
    );
  let cache;
  function atomic(fn) {
    db.exec("begin immediate");
    try {
      const result = fn();
      db.exec("commit");
      return result;
    } catch (e) {
      cache = undefined;
      if (db.isTransaction) db.exec("rollback");
      throw e;
    }
  }
  let api;
  function initialize() {
    if (upgrade)
      db.exec(`
 CREATE TABLE IF NOT EXISTS books(id TEXT PRIMARY KEY,data TEXT);
 ALTER TABLE books ADD COLUMN rev INTEGER NOT NULL DEFAULT 0;
 CREATE TABLE records(company TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
 section TEXT NOT NULL, key TEXT NOT NULL, pos INTEGER NOT NULL, data TEXT NOT NULL,
 PRIMARY KEY(company,section,key));
 CREATE INDEX register_order ON records(company,section,pos DESC);
 CREATE UNIQUE INDEX document_number ON records(company,json_extract(data,'$.no')) WHERE section='docs';
 CREATE INDEX document_date ON records(company,json_extract(data,'$.kind'),json_extract(data,'$.date')) WHERE section='docs';
 CREATE INDEX party_history ON records(company,json_extract(data,'$.party'),json_extract(data,'$.date')) WHERE section='docs';
 PRAGMA application_id=1330463299; PRAGMA user_version=1;`);
    const load = db.prepare("select data,rev from books where id=?");
    const revision = db.prepare("select rev from books where id=?");
    const rows = db.prepare(
      "select data from records where company=? and section=? order by pos desc",
    );
    const insert = db.prepare(
      "insert into records(company,section,key,pos,data) values(?,?,?,?,?)",
    );
    const update = db.prepare(
      "update records set data=?,pos=? where company=? and section=? and key=?",
    );
    const remove = db.prepare(
      "delete from records where company=? and section=? and key=?",
    );
    const advance = db.prepare("update books set rev=? where id=? and rev=?");
    const replace = db.prepare(
      "update books set data=?,rev=? where id=? and rev=?",
    );
    function read(id) {
      if (cache && cache.id === id && revision.get(id)?.rev === cache.data.rev)
        return cache.data;
      const query = () => {
        const root = load.get(id);
        if (!root) return null;
        const data = JSON.parse(root.data);
        data.rev = root.rev;
        for (const field of sections)
          data[field] = Array.from(rows.iterate(id, field), (r) =>
            JSON.parse(r.data),
          );
        cache = { id, data };
        return data;
      };
      if (db.isTransaction) return query();
      db.exec("begin");
      try {
        const result = query();
        db.exec("commit");
        return result;
      } catch (e) {
        cache = undefined;
        if (db.isTransaction) db.exec("rollback");
        throw e;
      }
    }
    // Positions count from the oldest end so prepending an invoice never shifts history.
    function sync(id, field, before, after) {
      if (before === after) return;
      const prior = new Map(before.map((row, i) => [key(row), i]));
      for (let i = 0; i < after.length; i++) {
        const row = after[i],
          k = key(row),
          pos = after.length - i,
          j = prior.get(k);
        if (j === undefined) insert.run(id, field, k, pos, JSON.stringify(row));
        else {
          prior.delete(k);
          if (
            before.length - j !== pos ||
            (before[j] !== row &&
              JSON.stringify(before[j]) !== JSON.stringify(row))
          )
            update.run(JSON.stringify(row), pos, id, field, k);
        }
      }
      for (const k of prior.keys()) remove.run(id, field, k);
    }
    function write(id, old, data, restore = false) {
      if (!db.isTransaction) throw Error("Transaction required");
      const root = header(data);
      if (!old)
        db.prepare("insert into books(id,data,rev) values(?,?,?)").run(
          id,
          root,
          data.rev,
        );
      else if (
        data.rev !== old.rev + 1 ||
        replace.run(root, data.rev, id, old.rev).changes !== 1
      )
        throw Error("Stale data. Reopen company.");
      if (restore) db.prepare("delete from records where company=?").run(id);
      for (const field of sections)
        sync(id, field, restore ? [] : old?.[field] || [], data[field]);
      cache = { id, data };
    }
    // Only called with the main process post() result. It preserves product order.
    function checkout(id, old, next) {
      if (
        !db.isTransaction ||
        next.rev !== old.rev + 1 ||
        advance.run(next.rev, id, old.rev).changes !== 1
      )
        throw Error("Stale data. Reopen company.");
      const doc = next.docs[0],
        items = [];
      insert.run(id, "docs", key(doc), next.docs.length, JSON.stringify(doc));
      next.items.forEach((row, i) => {
        if (row === old.items[i]) return;
        if (
          update.run(
            JSON.stringify(row),
            next.items.length - i,
            id,
            "items",
            key(row),
          ).changes !== 1
        )
          throw Error("Missing product");
        items.push([i, row]);
      });
      sync(id, "held", old.held, next.held);
      cache = { id, data: next };
      return { rev: next.rev, doc, items };
    }
    if (upgrade && legacy) {
      const migrate = db.prepare("update books set data=?,rev=? where id=?");
      for (const { id } of db.prepare("select id from books").all()) {
        const original = JSON.parse(load.get(id).data);
        migrate.run(header(original), original.rev, id);
        for (const field of sections) sync(id, field, [], original[field]);
        if (!isDeepStrictEqual(original, read(id)))
          throw Error("Company migration verification failed");
        cache = undefined;
      }
    }
    api = { read, write, checkout, atomic };
  }
  if (upgrade) atomic(initialize);
  else initialize();
  return api;
};
