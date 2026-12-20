// Measure persistence alone, excluding posting, printing, audit and daily backups.
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite"),
  open = require("./app/store.cjs"),
  { fresh, blank, post } = require("./app/logic.cjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omega-bench-"));
const db = new DatabaseSync(path.join(dir, "bench.sqlite"));
try {
  const store = open(db, dir);
  const data = fresh("Bench");
  data.items = Array.from({ length: 50000 }, (_, i) => ({
    id: "i" + i,
    name: "Product " + i,
    sku: String(i),
    stock: 500,
    unit: "pcs",
    price: 50000,
    cost: 20000,
    rate: 18,
  }));
  const sale = (d) =>
    post(d, { ...blank(), lines: [{ ...d.items[0], qty: 1 }] });
  const doc = sale(data).docs[0];
  data.docs = Array.from({ length: 10000 }, (_, i) => ({
    ...doc,
    id: "d" + i,
    no: "OLD-" + i,
  }));
  store.atomic(() => store.write("a", null, data));
  db.exec("create table baseline(id text primary key,data text)");
  db.prepare("insert into baseline values('a',?)").run(JSON.stringify(data));
  const update = db.prepare("update baseline set data=? where id='a'");
  const whole = [],
    delta = [];
  const changes = () => db.prepare("select total_changes() n").get().n;
  for (let i = 0; i < 10; i++) {
    const old = store.read("a"),
      next = sale(old);
    next.rev++;
    let start = performance.now();
    store.atomic(() => update.run(JSON.stringify(next)));
    whole.push(performance.now() - start);
    const before = changes();
    start = performance.now();
    store.atomic(() => store.checkout("a", old, next));
    delta.push(performance.now() - start);
    assert.equal(changes() - before, 3);
  }
  const median = (a) =>
    a
      .slice(1)
      .sort((x, y) => x - y)[4]
      .toFixed(2);
  console.log(
    "Full JSON",
    median(whole),
    "ms, incremental",
    median(delta),
    "ms",
  );
  assert.deepEqual(
    open(db, dir).read("a"),
    JSON.parse(db.prepare("select data from baseline").get().data),
  );
  console.log("Reopened data matches");
} finally {
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
