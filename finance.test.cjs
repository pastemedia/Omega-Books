const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  fresh,
  blank,
  post,
  books,
  voucher,
  gstWorking,
  financeAction,
  validateFinance,
  orderAction,
} = require("./app/logic.cjs");
function company() {
  const db = fresh("Example");
  db.settings.gst = "14ABCDE1234F1Z5";
  db.items = [
    {
      id: "x",
      name: "Product",
      price: 20000,
      cost: 10000,
      stock: 0,
      rate: 18,
      hsn: "1234",
      unit: "pcs",
    },
  ];
  db.parties = [{ id: "p", name: "Trade", gst: "14ABCDE1234F1Z5" }];
  return db;
}
const act = (db, op) => financeAction(db, op, "Owner").data;
function record(b, kind, opts = {}) {
  return post(b, {
    ...blank(kind),
    party: "p",
    date: "2026-04-02",
    lines: ["Expense", "Receipt", "Supplier payment"].includes(kind)
      ? []
      : [
          {
            ...b.items[0],
            price: kind.startsWith("Purchase") ? 10000 : 20000,
            qty: 1,
          },
        ],
    ...opts,
  });
}
const opening = {
  type: "journal",
  note: "Opening balances",
  date: "2026-03-31",
  lines: [
    { account: "Bank", amount: 100000 },
    { account: "Capital", amount: -100000 },
  ],
};
function scenario() {
  let b = act(company(), opening);
  b = record(b, "Purchase", {
    method: "Credit",
    inter: true,
    lines: [{ ...b.items[0], price: 10000, qty: 3 }],
  });
  b = record(b, "Sale", { paid: 100, second: 30, secondary: "Card" });
  b = record(b, "Receipt", { amount: 136, method: "Bank" });
  b = record(b, "Supplier payment", { amount: 100, method: "Bank" });
  return record(b, "Expense", { amount: 25 });
}
test("ledger, profit and balance sheet reconcile across fiscal period", () => {
  const b = scenario(),
    r = books(b, "2026-04-01", "2026-04-30");
  assert.equal(r.dr, r.cr);
  assert.equal(r.assets, r.liabilities + r.equity);
  assert.equal(r.profit, 7500);
  assert.equal(r.rows.get("Bank").opening, 100000);
  for (const [name, amount] of Object.entries({
    Inventory: 20000,
    Payables: -25400,
    Receivables: 0,
    Cash: 4500,
    Card: 3000,
    Bank: 103600,
    "Input IGST": 5400,
    "Output SGST": -1800,
  }))
    assert.equal(r.rows.get(name).closing, amount, name);
  assert.equal(r.gap, 0);
  assert.equal(r.issues.length, 0);
  const next = books(b, "2026-05-01", "2026-05-31");
  assert.equal(next.prior, r.profit);
  assert.equal(next.profit, 0);
  assert.equal(next.assets, next.equity + next.liabilities);
});
test("advances kept separate and nonfinancial documents excluded", () => {
  const b = record(scenario(), "Receipt", { amount: 50, target: "advance" });
  assert.equal(books(b).rows.get("Customer advances").closing, -5000);
  for (const kind of [
    "KOT",
    "Quotation",
    "Delivery challan",
    "Purchase order",
    "Proforma",
  ])
    assert.deepEqual(voucher(record(b, kind).docs[0]), []);
});
test("returns reduce GST, revenue, stock costs and quantity", () => {
  let b = record(scenario(), "Sales return");
  b = record(b, "Purchase return", { inter: true });
  const g = gstWorking(b);
  assert.deepEqual(g.amounts.out, [0, 0, 0]);
  assert.equal(g.amounts.input[2], 3600);
  assert.equal(g.hsn.find((row) => row[0] === "Outward")[4], 0);
  assert.equal(books(b).profit, -2500);
  assert.equal(books(b).gap, 0);
});
test("purchase review requires evidence and isolates matched input", () => {
  const b = scenario(),
    op = { type: "review", id: b.docs.at(-1).id, status: "Matched" };
  assert.throws(() => act(b, op));
  const updated = act(b, { ...op, reference: "Supplier ledger, April" });
  assert.equal(gstWorking(updated).amounts.matched[2], 5400);
  assert.equal(gstWorking(b).amounts.matched[2], 0);
  assert.equal(books(updated).dr, books(b).dr);
});
test("owner journals are append-only and reversal preserves old balances", () => {
  let b = act(company(), opening);
  assert.throws(() =>
    act(b, {
      ...opening,
      lines: [...opening.lines, { account: "Bank", amount: 10 }],
    }),
  );
  assert.throws(() => act(b, { ...opening, date: "2026-02-30" }));
  b = act(b, { type: "account", name: "Courier", group: "Expenses" });
  assert.throws(() =>
    act(b, { type: "account", name: "courier", group: "Income" }),
  );
  const reversal = {
    type: "reverse",
    no: "JV-00001",
    note: "Correction",
    date: "2026-04-05",
  };
  b = act(b, reversal);
  assert.throws(() => act(b, reversal));
  assert.equal(books(b, "", "2026-04-01").assets, 100000);
  assert.equal(books(b).assets, 0);
  validateFinance(b);
  assert.throws(() =>
    validateFinance({
      ...b,
      finance: {
        ...b.finance,
        entries: [{ ...b.finance.entries[0], lines: [] }],
      },
    }),
  );
});
test("period lock blocks journal, bill, split and review until reopened", () => {
  const b = act(scenario(), { type: "lock", date: "2026-04-30" });
  assert.throws(() => record(b, "Sale"), /closed/);
  assert.throws(() => act(b, opening), /closed/);
  assert.throws(
    () => act(b, { type: "review", status: "Pending", id: b.docs.at(-1).id }),
    /closed/,
  );
  const order = {
    ...blank(),
    date: "2026-04-01",
    lines: [{ ...b.items[0], qty: 2 }],
  };
  assert.throws(
    () =>
      orderAction(b, {
        type: "split",
        id: "y",
        now: 1,
        order,
        counts: { x: 1 },
        method: "Cash",
      }),
    /closed/,
  );
  assert.doesNotThrow(() => record(act(b, { type: "lock", date: "" }), "Sale"));
});
test("opening inventory differences remain visible until explicitly posted", () => {
  let b = company();
  b.items[0].stock = 8;
  assert.equal(books(b).gap, 80000);
  b = act(b, {
    ...opening,
    lines: [
      { account: "Inventory", amount: 80000 },
      { account: "Capital", amount: -80000 },
    ],
  });
  assert.equal(books(b).gap, 0);
});
test("outward rate groups preserve odd paise CGST and SGST across rates", () => {
  const b = company();
  const purchase = record(b, "Purchase", {
    lines: [{ ...b.items[0], price: 10000, qty: 6 }],
    vendorRef: "AB1",
  });
  const sold = record(purchase, "Sale", {
    place: "Manipur",
    lines: [
      { ...b.items[0], rate: 5, price: 10020, qty: 1 },
      { ...b.items[0], rate: 18, price: 10006, qty: 1 },
    ],
  });
  const { outward, supplies } = gstWorking(sold);
  assert.equal(outward.length, 2);
  for (const [i, name] of ["net", "cgst", "sgst", "igst", "total"].entries())
    assert.equal(
      outward.reduce((acc, r) => acc + r[i + 9], 0),
      sold.docs[0][name],
    );
  assert.equal(
    supplies.find((r) => r[0].startsWith("Outward"))[6],
    sold.docs[0].total,
  );
});
test("tax checks flag supplier duplicates without removing either purchase", () => {
  const first = record(company(), "Purchase", {
    vendorRef: "XYZ",
    place: "Manipur",
  });
  const g = gstWorking(
    record(first, "Purchase", { vendorRef: "xyz", place: "Manipur" }),
  );
  assert.equal(g.checks.length, 2);
  assert(g.issues.some((r) => r[2].includes("duplicate")));
});
const {
  buyingAction,
  orderStatus,
  reorderPlan,
  supplierPrices,
  distribute,
  available,
  lotQty,
  tenderTotals,
} = require("./app/logic.cjs");
const buy = (db, a, role = "Owner") => buyingAction(db, a, "Ops", role);
function setupOrder() {
  const b = company();
  return record(b, "Purchase order", {
    lines: [{ ...b.items[0], price: 10000, qty: 4 }],
  });
}
test("PO approvals, rejection, closing remaining lines and reorder coverage", () => {
  const db = setupOrder(),
    id = db.docs[0].id;
  assert.equal(reorderPlan(db, "")[0].qty, 6);
  assert.throws(() => buy(db, { type: "approve", id }, "Manager"));
  assert.throws(() => buy(db, { type: "reject", id }));
  const rejected = buy(db, { type: "reject", id, note: "price" });
  assert.equal(reorderPlan(rejected, "")[0].qty, 10);
  assert.throws(() => buy(rejected, { type: "approve", id }));
  const approved = buy(db, { type: "approve", id });
  const closed = buy(approved, { type: "close", id, note: "Cancelled" });
  assert.equal(orderStatus(closed, db.docs[0]).status, "Closed");
  assert.throws(() =>
    buy(closed, {
      type: "receive",
      id,
      date: "2026-04-03",
      rows: [{ qty: 1 }],
    }),
  );
});
test("partial receipts accrue inventory once and a matched supplier bill recognizes GST and payable", () => {
  const b = setupOrder(),
    order = b.docs[0],
    id = order.id;
  const receive = {
    type: "receive",
    id,
    date: "2026-04-03",
    rows: [{ qty: 2 }],
  };
  assert.throws(() => buy(b, receive));
  const ok = buy(b, { type: "approve", id });
  assert.throws(() => buy({ ...ok, finance: { lock: receive.date } }, receive));
  const partial = buy(ok, receive, "Manager");
  assert.equal(orderStatus(partial, order).status, "Partial");
  assert.equal(partial.items[0].stock, 2);
  const account = "Goods received not invoiced";
  assert.equal(books(partial).rows.get(account).closing, -20000);
  assert.equal(books(partial).gap, 0);
  assert.equal(gstWorking(partial).amounts.input[0], 0);
  assert.throws(() => buy(partial, { ...receive, rows: [{ qty: 3 }] }));
  const bill = {
    type: "bill",
    id: partial.docs[0].id,
    ref: "ABC",
    date: "2026-04-04",
  };
  const invoiced = buy(partial, bill);
  assert.equal(invoiced.items[0].stock, 2);
  assert.equal(books(invoiced).rows.get(account).closing, 0);
  assert.equal(books(invoiced).rows.get("Payables").closing, -23600);
  assert.equal(books(invoiced).gap, 0);
  assert.equal(gstWorking(invoiced).amounts.input[0], 1800);
  assert.equal(tenderTotals(invoiced.docs).Cash, 0);
  assert.throws(() => buy(invoiced, { ...bill, ref: "other" }));
  const full = buy(invoiced, receive);
  assert.equal(orderStatus(full, order).status, "Received");
  assert.throws(() => buy(full, receive));
  assert.throws(() =>
    buy(full, { ...bill, id: full.docs[0].id, ref: " abc " }),
  );
});
test("receipts respect tracked batches at the PO warehouse", () => {
  let b = distribute(company(), { type: "site", name: "Factory" });
  b = distribute(b, {
    type: "track",
    site: "W1",
    mode: "Batch",
    qty: 0,
    item: "x",
    date: "2026-04-01",
  });
  b = record(b, "Purchase order", { site: "W1" });
  const id = b.docs[0].id;
  b = buy(b, { type: "approve", id });
  const action = {
    type: "receive",
    id,
    date: "2026-04-02",
    rows: [{ qty: 1 }],
  };
  assert.throws(() => buy(b, action));
  const received = buy(b, { ...action, rows: [{ qty: 1, batch: "LOT1" }] });
  assert.equal(available(received.items[0], ""), 0);
  assert.equal(lotQty(received.items[0], "W1", "LOT1"), 1);
});
test("supplier comparison uses net purchase price and current quotes", () => {
  const b = record(company(), "Purchase", { discount: 10 });
  b.parties.push({ id: "p2", name: "Other" });
  assert.equal(supplierPrices(b, "x")[0].price, 9000);
  const op = { type: "quote", item: "x", party: "p2", price: 8500 };
  assert.throws(() => buy(b, op, "Cashier"));
  const quoted = buy(b, op, "Manager");
  assert.equal(reorderPlan(quoted, "")[0].offer.party, "p2");
  assert.equal(supplierPrices(quoted, "x").length, 2);
});
test("converted pre-1.9 orders stay out of incoming stock", () => {
  const b = setupOrder(),
    po = b.docs[0];
  delete po.approvalRequired;
  const prior = record(b, "Purchase", { note: "From " + po.no });
  assert.equal(orderStatus(prior, po).status, "Previously converted");
  assert.equal(reorderPlan(prior, "")[0].incoming, 0);
  assert.throws(() => buy(prior, { type: "approve", id: po.id }));
});
