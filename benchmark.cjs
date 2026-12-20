// Deterministic synthetic loads. Run after npm run build.
const logic = require(process.argv[2] || "./app/logic.cjs");
const { performance } = require("node:perf_hooks");
const rows = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const items = rows(1500, (id) => ({ id, stock: 0, reorder: 5 }));
const docs = rows(3000, (i) => ({
  kind: "Purchase",
  id: "p" + i,
  no: "P" + i,
  party: "s" + (i % 40),
  date: "2026-01-01",
  lines: [{ id: i % items.length, qty: 2, net: i + 100 }],
}));
const sales = rows(5000, (i) => ({
  kind: "Sale",
  id: "s" + i,
  total: 1000 + i,
  paid: 0,
  dueDate: "2026-02-01",
}));
const db = {
  items,
  docs,
  fulfilment: { notes: sales.map((d) => ({ id: d.id, next: "2026-03-01" })) },
};
function measure(name, fn) {
  const samples = [];
  let value;
  for (let i = 0; i < 6; i++) {
    const start = performance.now();
    value = fn();
    if (i) samples.push(performance.now() - start);
  }
  console.log(name, samples.sort((a, b) => a - b)[2].toFixed(2) + "ms", value);
}
measure("Reorder", () =>
  logic.reorderPlan(db, "").reduce((s, r) => s + r.offer.price, 0),
);
measure(
  "Collections",
  () =>
    logic
      .collections({ ...db, docs: sales }, "2026-04-01")
      .filter((r) => r.followUpDue).length,
);
const order = { id: "a", lines: rows(1200, () => ({ qty: 5 })) };
const shipped = {
  docs: [
    {
      kind: "Sale",
      salesOrderId: "a",
      lines: order.lines.map((_, salesLine) => ({ salesLine, qty: 3 })),
    },
  ],
};
measure("Dispatch", () =>
  logic.salesProgress(shipped, order).remaining.reduce((a, b) => a + b, 0),
);
const catalog = logic.fresh("Benchmark");
catalog.items = rows(50000, (i) => ({
  id: "sku" + i,
  name: "Item " + i,
  stock: 10,
  cost: 500,
  price: 1000,
  rate: 18,
}));
const draft = {
  ...logic.blank("Sale"),
  lines: [{ ...catalog.items.at(-1), qty: 1 }],
};
measure(
  "Post (50k catalog)",
  () => logic.post(catalog, draft).items.at(-1).stock,
);
