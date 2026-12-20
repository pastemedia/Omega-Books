const { test } = require("node:test"),
  assert = require("node:assert/strict");
const { blank, calculate, post, fresh } = require("./app/logic.cjs");
const db = fresh("Test"),
  s = db.settings;
db.items = [
  { id: "a", name: "Paper", stock: 30, rate: 18, price: 10000 },
  {
    id: "b",
    name: "Book",
    stock: 0,
    rate: 5,
    price: 20000,
    bom: [{ id: "a", qty: 5 }],
  },
];
const x = { ...blank(), lines: [{ ...db.items[0], qty: 1 }] };
test("GST inclusive, exclusive, composition and interstate", () => {
  assert.equal(calculate(x, s).total, 11800);
  assert.equal(calculate({ ...x, inter: true }, s).igst, 1800);
  assert.equal(calculate(x, { ...s, inclusive: true }).total, 10000);
  assert.equal(calculate(x, { ...s, tax: "Composition" }).tax, 0);
});
test("discount totals reconcile", () => {
  for (let i = 0; i < 3000; i++) {
    let t = calculate(
      {
        ...x,
        lines: db.items.map((l) => ({ ...l, qty: 1 })),
        discount: i / 100,
      },
      s,
    );
    assert.equal(t.net, 30000 - i);
    assert.equal(t.cgst + t.sgst + t.net, t.total);
  }
});
test("production with wastage", () => {
  let n = post(db, {
    ...blank("Production"),
    lines: [{ ...db.items[1], qty: 2 }],
    waste: 10,
  });
  assert.deepEqual(
    n.items.map((i) => i.stock),
    [19, 2],
  );
});
test("stock, returns, duplicate posting and insufficient stock", () => {
  let n = post(db, x);
  assert.equal(n.items[0].stock, 29);
  assert.throws(() => post(n, x));
  assert.equal(
    post(n, { ...blank("Sales return"), lines: x.lines }).items[0].stock,
    30,
  );
  assert.throws(() => post(db, { ...x, lines: [{ ...x.lines[0], qty: 31 }] }));
  assert.equal(db.items[0].stock, 30);
});
test("credit controls and IRN", () => {
  let p = { ...db, parties: [{ id: "c", limit: 200, gst: "test" }] };
  let sale = { ...x, party: "c", method: "Credit" };
  let n = post(p, sale);
  assert.equal(n.docs[0].paid, 0);
  assert.throws(() => post(n, { ...sale, id: "next" }));
  assert.throws(() => post({ ...p, settings: { ...s, irn: true } }, sale));
  assert.throws(() => post(db, { ...x, method: "Credit" }));
});
test("installer path supports Unicode, rejects nesting and unavailable drives", () => {
  const storage = require("./app/storage.cjs"),
    fs = require("fs"),
    path = require("path");
  const parent = fs.mkdtempSync(path.join(require("os").tmpdir(), "books-")),
    root = path.join(parent, "Program Files"),
    data = path.join(parent, "Records ২০২৬"),
    config = path.join(root, "omega-data-path.txt");
  fs.mkdirSync(root);
  fs.mkdirSync(data);
  assert.throws(() => storage(root));
  for (const name of [data, "\ufeff" + data]) {
    fs.writeFileSync(config, name, "utf16le");
    assert.equal(storage(root), fs.realpathSync(data));
  }
  for (const name of [parent, root, path.join(parent, "missing"), "relative"]) {
    fs.writeFileSync(config, name, "utf16le");
    assert.throws(() => storage(root));
  }
});
