const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { DatabaseSync } = require("node:sqlite"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const open = require("./app/store.cjs"),
  { fresh, blank, post } = require("./app/logic.cjs");
const json = (x) => JSON.parse(JSON.stringify(x));
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omega-"));
  const db = new DatabaseSync(path.join(dir, "books.sqlite"));
  t.after(() => {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  db.exec(
    "create table books(id text primary key,data text);pragma application_id=1330463298",
  );
  const data = json(fresh("Legacy", true));
  for (const id of ["a", "b"])
    db.prepare("insert into books values(?,?)").run(id, JSON.stringify(data));
  return { dir, db, data };
}
test("upgrade preserves two companies, backup, order and typed IDs", (t) => {
  const { dir, db, data } = fixture(t);
  const s = open(db, dir);
  const backup = new DatabaseSync(
    path.join(
      dir,
      fs.readdirSync(dir).find((n) => n.startsWith("before-upgrade")),
    ),
  );
  assert.deepEqual(
    JSON.parse(backup.prepare("select data from books").get().data),
    data,
  );
  backup.close();
  const old = s.read("a");
  assert.deepEqual(old, data);
  const next = {
    ...old,
    rev: 1,
    items: [{ id: 1 }, { id: "1" }, ...old.items.slice(1).reverse()],
  };
  s.atomic(() => s.write("a", old, next));
  assert.throws(() => s.atomic(() => s.write("a", old, next)), /Stale/);
  assert.deepEqual(s.read("b"), data);
  assert.deepEqual(open(db, dir).read("a"), next);
  assert.equal(
    db.prepare("pragma integrity_check").get().integrity_check,
    "ok",
  );
});
test("bad legacy records roll back all companies and schema", (t) => {
  const { dir, db, data } = fixture(t);
  db.prepare("update books set data=? where id='b'").run(
    JSON.stringify({ ...data, docs: [...data.docs, data.docs[0]] }),
  );
  assert.throws(() => open(db, dir), /UNIQUE/);
  assert.equal(
    db.prepare("pragma application_id").get().application_id,
    1330463298,
  );
  assert.deepEqual(
    JSON.parse(db.prepare("select data from books where id='a'").get().data),
    data,
  );
  assert.equal(db.prepare("pragma table_info(books)").all().length, 2);
});
test("sale changes three rows, rejects duplicate and rolls back stock on failure", (t) => {
  const { dir, db, data } = fixture(t),
    s = open(db, dir);
  const old = s.read("a"),
    next = post(old, { ...blank(), lines: [{ ...old.items[0], qty: 1 }] });
  next.rev++;
  assert.throws(
    () =>
      s.atomic(() => {
        s.checkout("a", old, next);
        throw Error("audit failure");
      }),
    /audit failure/,
  );
  assert.deepEqual(s.read("a"), data);
  const count = () => db.prepare("select total_changes() n").get().n;
  const start = count();
  const delta = s.atomic(() => s.checkout("a", old, next));
  assert.equal(count() - start, 3);
  assert.equal(delta.items.length, 1);
  assert.throws(
    () => s.atomic(() => s.checkout("a", next, { ...next, rev: 2 })),
    /UNIQUE/,
  );
  assert.deepEqual(s.read("a"), json(next));
  const restored = { ...data, rev: 2 };
  s.atomic(() => s.write("a", next, restored, true));
  assert.deepEqual(open(db, dir).read("a"), restored);
});
