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
const { jobAction, materialPlan, productMargins } = require("./app/logic.cjs");
const job = (db, op, role = "Manager") =>
  jobAction(
    db,
    { id: db.jobs?.[0].id, date: "2026-04-07", ...op },
    "Operator",
    role,
  );
function factory() {
  const b = record(company(), "Purchase", {
    lines: [{ ...company().items[0], qty: 10, price: 10000 }],
  });
  b.items.push({
    id: "f",
    name: "Box",
    unit: "pcs",
    cost: 0,
    stock: 0,
    price: 40000,
    rate: 18,
    bom: [{ id: "x", qty: 2 }],
  });
  return b;
}
const plan = { type: "plan", site: "", item: "f", qty: 4, waste: 0 };
test("material plan aggregates shortages and locks the recipe without reserving stock", () => {
  const b = job(factory(), plan),
    second = job(b, plan);
  assert.equal(materialPlan(second, "")[0].short, 6);
  second.items[1].bom[0].qty = 3;
  const started = job(second, { type: "start" });
  assert.equal(started.items[0].stock, 2);
  assert.throws(
    () => job(started, { type: "start", id: b.jobs[0].id }),
    /Insufficient/,
  );
  assert.equal(started.items[0].stock, 2);
  assert.throws(() => job(b, { type: "start", tags: { x: { actual: 9 } } }));
  assert.equal(
    job(b, { type: "start", tags: { x: { actual: 9 } }, note: "Extra trim" })
      .jobs[0].materials,
    90000,
  );
});
test("WIP to partial and final output reconciles stock, accrual and realised margin", () => {
  const b = job(job(factory(), plan), { type: "start" });
  const costed = job(b, {
    type: "cost",
    labour: 12000,
    overhead: 8000,
    note: "Setup",
  });
  assert.equal(books(costed).rows.get("Work in progress").closing, 100000);
  assert.equal(books(costed).rows.get("Accrued expenses").closing, -20000);
  const partial = job(costed, { type: "finish", qty: 1, checked: true });
  assert.equal(partial.jobs[0].wip, 75000);
  assert.equal(partial.items[1].cost, 25000);
  assert.throws(() => job(partial, { type: "finish", qty: 4, checked: true }));
  assert.throws(() => job(partial, { type: "finish", qty: 3 }));
  const complete = job(partial, { type: "finish", qty: 3, checked: true });
  assert.equal(books(complete).rows.get("Work in progress").closing, 0);
  assert.equal(books(complete).gap, 0);
  assert.throws(() => job(complete, { type: "finish", qty: 1, checked: true }));
  const sold = record(complete, "Sale", {
    date: "2026-04-08",
    lines: [{ ...complete.items[1], qty: 2 }],
  });
  const returned = record(sold, "Sales return", {
    date: "2026-04-09",
    lines: [{ ...complete.items[1], qty: 1 }],
  });
  assert.deepEqual(productMargins(returned)[0], {
    name: "Box",
    qty: 1,
    revenue: 40000,
    cost: 25000,
  });
  assert.equal(books(returned).profit, 15000);
});
test("production locks, access, rejection and write-off", () => {
  const b = job(factory(), plan);
  assert.throws(() => job(b, { type: "start" }, "Cashier"));
  assert.throws(() =>
    job({ ...b, finance: { lock: "2026-04-07" } }, { type: "start" }),
  );
  const started = job(b, { type: "start" });
  const loss = { type: "scrap", note: "Damaged" };
  assert.throws(() => job(started, loss));
  assert.equal(
    books(job(started, loss, "Owner")).rows.get("Production losses").closing,
    80000,
  );
  const short = job(started, {
    type: "finish",
    qty: 2,
    final: true,
    note: "Rejected",
    checked: true,
  });
  assert.equal(short.jobs[0].rejected, 2);
  assert.equal(short.items[1].cost, 40000);
});
test("work orders respect tracked inputs and finished serials", () => {
  const b = factory();
  const opening = {
    type: "track",
    site: "",
    date: "2026-04-05",
    mode: "Batch",
    item: "x",
    qty: 10,
    batch: "B-4",
  };
  const raw = distribute(b, opening);
  const tagged = distribute(raw, {
    ...opening,
    item: "f",
    qty: 0,
    mode: "Serial",
  });
  const planned = job(tagged, { ...plan, qty: 2 });
  assert.throws(() => job(planned, { type: "start" }));
  const started = job(planned, {
    type: "start",
    tags: { x: { batch: "B-4" } },
  });
  assert.equal(lotQty(started.items[0], "", "B-4"), 6);
  const finished = job(started, {
    type: "finish",
    qty: 2,
    checked: true,
    tags: { serials: "S-1,S-2" },
  });
  assert.equal(lotQty(finished.items[1], "", "S-1"), 1);
  assert.equal(finished.docs[0].movements[0].code, "S-1, S-2");
});
const {
  fulfil,
  salesProgress,
  advanceLeft,
  collections,
  balances,
} = require("./app/logic.cjs");
const service = (b, a, role = "Manager") =>
  fulfil(b, { date: "2026-04-04", ...a }, "Ops", role);
function salesOrder() {
  const b = factory();
  return record(b, "Sales order", {
    lines: [{ ...b.items[0], qty: 4 }],
    discount: 10,
  });
}
test("partial dispatch posts exactly one stock and revenue entry per linked pair", () => {
  const b = salesOrder(),
    order = b.docs[0];
  const a = {
    type: "dispatch",
    id: order.id,
    rows: [{ qty: 1 }],
    dueDate: "2026-04-10",
  };
  assert.equal(order.paid, 0);
  assert.throws(() => service(b, a, "Cashier"));
  assert.throws(() => service(b, { ...a, dueDate: "2026-04-01" }));
  const part = service(b, a);
  const [invoice, challan] = part.docs;
  assert.equal(challan.invoiceId, invoice.id);
  assert.equal(challan.movements.length, 0);
  assert.deepEqual(voucher(challan), []);
  assert.equal(part.items[0].stock, 9);
  assert.equal(salesProgress(part, order).status, "Partial");
  assert.throws(() => service(part, { ...a, rows: [{ qty: 4 }] }));
  const full = service(part, { ...a, rows: [{ qty: 3 }] });
  assert.equal(full.items[0].stock, 6);
  assert.equal(full.docs[0].total + invoice.total, order.total);
  assert.equal(books(full).rows.get("Receivables").closing, order.total);
  assert.equal(books(full).gap, 0);
  assert.equal(salesProgress(full, order).status, "Delivered");
  assert.throws(() => service(full, a));
});
test("order cancellation and finance locks prevent further goods issues", () => {
  const b = salesOrder(),
    id = b.docs[0].id;
  assert.throws(() => service(b, { type: "close", id }));
  const closed = service(b, {
    type: "close",
    id,
    note: "Cancelled by customer",
  });
  const a = { type: "dispatch", id, rows: [{ qty: 1 }] };
  assert.throws(() => service(closed, a));
  assert.throws(() => service({ ...b, finance: { lock: "2026-04-04" } }, a));
  assert.equal(closed.items[0].stock, 10);
});
test("advance allocation is noncash, date checked and limited to same customer and open amount", () => {
  const b = record(factory(), "Receipt", { target: "advance", amount: 300 });
  const original = b.docs[0];
  const sold = record(b, "Sale", { method: "Credit", dueDate: "2026-04-10" });
  const invoice = sold.docs[0].id;
  const op = { type: "advance", id: original.id, invoice, amount: 10000 };
  assert.throws(() => service(sold, { ...op, date: "2026-04-01" }));
  assert.throws(() => service(sold, { ...op, amount: 24000 }));
  assert.throws(() =>
    service(
      {
        ...sold,
        docs: [{ ...sold.docs[0], party: "other" }, ...sold.docs.slice(1)],
      },
      op,
    ),
  );
  const partial = service(sold, op);
  assert.equal(advanceLeft(partial.docs, original), 20000);
  assert.equal(balances(partial.docs).get(invoice), 13600);
  assert.equal(books(partial).rows.get("Customer advances").closing, -20000);
  assert.equal(books(partial).rows.get("Receivables").closing, 13600);
  assert.deepEqual(tenderTotals(partial.docs), tenderTotals(sold.docs));
  assert.equal(collections(partial, "2026-04-12")[0].days, 2);
  const noted = service(partial, {
    type: "follow",
    id: invoice,
    note: "Copy requested",
  });
  assert.equal(collections(noted)[0].last.note, "Copy requested");
  const full = service(noted, { ...op, amount: 13600 });
  assert.equal(collections(full).length, 0);
  assert.throws(() => service(full, op));
  assert.equal(advanceLeft(full.docs, original), 6400);
});

const bankLogic = require("./app/logic.cjs");
const runBank = (db, action, op) =>
  bankLogic.bankAction(
    db,
    { account: "Bank", action, date: "2025-03-01", ...op },
    "Owner",
  ).data;
test("Bank CSV, duplicates, partial allocation, closed books and undo", () => {
  const raw =
    "Date,Description,Reference,Debit,Credit\n01/03/2025,Deposit,0001,,500.01\n02/03/2025,Fee,0002,15,";
  let db = runBank(company(), "transfer", {
    from: "UPI",
    to: "Bank",
    amount: 50001,
    note: "Deposit",
  });
  db = runBank(db, "import", { raw, file: "a.csv" });
  assert.throws(() => runBank(db, "import", { raw }), /already/);
  assert.throws(() => bankLogic.parseStatement(raw.replace("01/03", "31/02")));
  const report = () => bankLogic.bankReport(db, "Bank");
  const op = {
    row: report().statement[0].id,
    entry: report().ledger[0].id,
    amount: 30000,
  };
  assert.throws(() =>
    runBank(db, "match", { ...op, row: report().statement[1].id, amount: 100 }),
  );
  db = runBank(db, "match", op);
  assert.equal(report().bookOpen, 20001);
  assert.equal(report().bankOpen, 18501);
  assert.throws(() => runBank(db, "match", op));
  const id = report().matches[0].id;
  assert.throws(
    () =>
      runBank(
        financeAction(db, { type: "lock", date: "2025-03-01" }, "Owner").data,
        "undo",
        { id },
      ),
    /closed/,
  );
  db = runBank(db, "undo", { id });
  assert.equal(report().bookOpen, 50001);
  validateFinance(db);
  assert.equal(bankLogic.cashFlow(db).inflow, 0);
});
test("Cheques affect named accounts only on clearance", () => {
  let db = runBank(company(), "account", { name: "Current" });
  const op = {
    account: "Current",
    direction: "Received",
    party: "p",
    number: "001",
    amount: 90025,
  };
  db = runBank(db, "cheque", op);
  assert.throws(() => runBank(db, "cheque", op));
  assert.equal(db.docs.length, 0);
  const clear = {
    account: "Current",
    id: db.finance.banking.cheques[0].id,
    status: "Cleared",
  };
  db = runBank(db, "resolve", clear);
  assert.throws(() => runBank(db, "resolve", clear));
  assert.equal(bankLogic.bankReport(db, "Current").closing, 90025);
  assert.equal(bankLogic.cashFlow(db, "2025-03-02").opening, 90025);
  db = runBank(db, "cheque", { ...op, number: "002", direction: "Issued" });
  db = runBank(db, "resolve", {
    ...clear,
    id: db.finance.banking.cheques[0].id,
    status: "Bounced",
    note: "Returned",
  });
  assert.equal(db.docs.length, 1);
});
test("Migration normalizes prices, flags duplicates and leaves original inventory intact", () => {
  const db = company();
  const result = bankLogic.preview(db, "items", [
    ["Item Name", "Item Code", "Selling Price", "Stock", "Service", "Memo"],
    ["Lamp", "0009", "20.03", 2, "no"],
    ["Lamp", "0009", 25],
    ["Work", "w", 20, 3, "yes"],
    ["Invalid", "x", "0.001"],
  ]);
  assert.equal(result.records[0].price, 2003);
  assert.equal(result.records[0].sku, "0009");
  assert.deepEqual(result.ignored, ["memo"]);
  assert.deepEqual(
    result.errors.map((e) => e[0]),
    [3, 4, 5],
  );
  assert.equal(db.items.length, 1);
});
test("Migration validates parties and reports duplicate headers", () => {
  const grid = [
    ["Party name", "Party type", "Mobile", "Credit limit"],
    ["trade", "supplier"],
    ["A", "both", "0004", 450],
    ["B", "other"],
  ];
  const result = bankLogic.preview(company(), "parties", grid);
  assert.equal(result.errors.length, 2);
  assert.equal(result.records[0].limit, 450);
  assert.equal(result.records[0].phone, "0004");
  assert.throws(
    () =>
      bankLogic.preview(company(), "parties", [["name", "party name", "type"]]),
    /Duplicate/,
  );
});
const { gstr1, supplyJSON, irpPreview } = require("./app/logic.cjs");
function gstDemo() {
  const b = company();
  b.settings.gst = "14AAAAA0000A1Z9";
  b.parties[0].gst = "14BBBBB0000B1Z0";
  b.items[0].stock = 100;
  return b;
}
test("GSTR-1 separates consumers, registered sales and credits and nets HSN", () => {
  let b = record(gstDemo(), "Sale", { place: "Manipur" });
  b = record(b, "Sales return", { place: "14", sourceNo: b.docs[0].no });
  b = record(b, "Sale", { party: "", place: "14" });
  b = record(b, "Sale", {
    party: "",
    place: "Assam",
    inter: true,
    lines: [{ ...b.items[0], price: 10000000, qty: 1 }],
  });
  const { json, issues } = gstr1(b, "2026-04");
  assert.deepEqual(issues, []);
  assert.equal(json.fp, "042026");
  assert.equal(json.b2b[0].inv[0].itms[0].itm_det.camt, 18);
  assert.equal(json.cdnr[0].nt[0].val, 236);
  assert.equal(json.hsn.hsn_b2b[0].txval, 0);
  assert.equal(json.b2cs[0].txval, 200);
  assert.equal(json.b2cl[0].inv[0].val, 118000);
  assert.equal(json.doc_issue.doc_det.length, 2);
  assert.equal(gstr1(b, "2026-05").json, null);
  b.docs[0].place = "14";
  assert.equal(gstr1(b, "2026-04").json, null);
});
test("Road transport, combined IRP and draft controls", () => {
  const b = gstDemo();
  const v = {
    fromAddress: "Main street",
    toAddress: "Station road",
    fromCity: "Imphal",
    toCity: "Imphal",
    fromPin: "795001",
    toPin: "795002",
    vehicle: "MN01AB1234",
    distance: "12",
  };
  const x = {
    ...blank("Sale"),
    party: "p",
    place: "14",
    lines: [{ ...b.items[0], qty: 1 }],
  };
  const d = irpPreview(b, x);
  assert.equal(supplyJSON(d, v, "E-way bill").billLists[0].totInvValue, 236);
  b.settings.irn = true;
  assert.throws(() => post(b, x), /IRN/);
  assert.equal(b.docs.length, 0);
  const draft = irpPreview(b, x);
  assert.throws(() => supplyJSON(draft, v, "E-way bill"), /IRP/);
  const [invoice] = supplyJSON(draft, v, "E-invoice + transport");
  assert.equal(invoice.ItemList[0].CgstAmt, 18);
  assert.equal(invoice.EwbDtls.Distance, 12);
  assert.throws(() => supplyJSON(draft, { ...v, toPin: "" }, "E-invoice"));
  assert.equal(b.items[0].stock, 100);
});
test("GST export blocks bad checksum and inconsistent tax, references separately audited", () => {
  let b = record(gstDemo(), "Sale", { place: "14" });
  const d = b.docs[0];
  assert.throws(() => act(b, { type: "portal", id: d.id, irn: "bad" }));
  b = act(b, { type: "portal", id: d.id, eway: "123456789012" });
  assert.equal(b.finance.portal[d.id].eway, "123456789012");
  d.total++;
  assert.equal(gstr1(b, "2026-04").json, null);
  d.total--;
  d.person.gst = "14BBBBB0000B1Z1";
  assert.match(gstr1(b, "2026-04").issues[0][1], /checksum/);
});
test("GST3.2.4 uses classified supplies and operator summaries without duplicating revenue", () => {
  let b = gstDemo();
  const addSale = (price, rate, party, place) => {
    b = record(b, "Sale", {
      date: "2026-11-15",
      party,
      place,
      inter: place !== "14",
      lines: [
        {
          ...b.items[0],
          name: "Laptops",
          unit: "NOS",
          hsn: "847130",
          price,
          rate,
          qty: 1,
        },
      ],
    });
    return b.docs[0].id;
  };
  addSale(10000000, 18, "p", "14");
  addSale(12000000, 18, "", "27");
  const op = addSale(5000000, 18, "", "14");
  const zero = addSale(1500000, 0, "p", "14");
  assert.equal(gstr1(b, "2026-11").json, null);
  const choices = {
    [zero]: { kind: "nil_amt" },
    [op]: { kind: "operator", etin: "18CCCCC0000C1ZJ" },
  };
  const { issues, json } = gstr1(b, "2026-11", "GST3.2.4", choices);
  assert.deepEqual(issues, []);
  assert.equal(json.version, "GST3.2.4");
  assert.equal(json.hash, "hash");
  assert.equal(json.b2cs[0].typ, "OE");
  assert.equal(json.nil.inv[0].sply_ty, "INTRAB2B");
  assert.equal(json.nil.inv[0].nil_amt, 15000);
  assert.equal(json.supeco.clttx[0].suppval, 50000);
  assert.equal(json.hsn.hsn_b2c[0].txval, 170000);
  assert.equal(json.hsn.hsn_b2b[0].desc, "Laptops");
  assert.equal(json.doc_issue.doc_det[0].docs[0].net_issue, 4);
  assert.deepEqual(Object.keys(json.b2cl[0].inv[0].itms[0].itm_det).sort(), [
    "csamt",
    "iamt",
    "rt",
    "txval",
  ]);
  if (process.env.OMEGA_FORMAT_SAMPLE)
    require("node:fs").writeFileSync(
      process.env.OMEGA_FORMAT_SAMPLE,
      JSON.stringify(json, null, 2),
    );
  assert.equal(
    gstr1(b, "2026-11", "GST3.2.4", { ...choices, [op]: { kind: "nil_amt" } })
      .json,
    null,
  );
  b.docs.shift();
  const previous = gstr1(b, "2026-11", "legacy").json;
  assert.equal(previous.b2cs[0].ty, "OE");
  assert.equal(previous.version, undefined);
});

test("Backup verification rejects unmatched, reversed or excessive bank allocations", () => {
  let b = runBank(company(), "transfer", {
    from: "UPI",
    to: "Bank",
    amount: 10000,
    note: "Settlement",
  });
  b = runBank(b, "import", {
    raw: "Date,Reference,Amount\n01/03/2025,A123,100",
    file: "s.csv",
  });
  const r = bankLogic.bankReport(b, "Bank");
  b = runBank(b, "match", {
    row: r.statement[0].id,
    entry: r.ledger[0].id,
    amount: 7500,
  });
  validateFinance(b);
  for (const patch of [
    { entry: "missing" },
    { amount: -100 },
    { amount: 10001 },
    { row: "missing" },
  ]) {
    const copy = structuredClone(b);
    Object.assign(copy.finance.banking.matches[0], patch);
    assert.throws(() => validateFinance(copy), /bank allocation/);
  }
  assert.throws(
    () =>
      bankLogic.parseStatement(
        "Date,Reference,Amount,Debit\n01/03/2025,A,100,100",
      ),
    /amount format/,
  );
});
test("Restore checks GST references and ledger identity", () => {
  const b = record(gstDemo(), "Sale", { place: "14" });
  const saved = act(b, {
    type: "portal",
    id: b.docs[0].id,
    eway: "123456789012",
  });
  validateFinance(saved);
  assert.throws(() => validateFinance({ ...saved, docs: [] }), /GST reference/);
  const journal = act(company(), opening);
  journal.finance.entries.push(journal.finance.entries[0]);
  assert.throws(() => validateFinance(journal), /journal/);
});
test("Indexed quotes retain latest weighted price and newest follow-up", () => {
  const b = company();
  b.docs = [
    {
      kind: "Purchase",
      party: "p",
      date: "2026-04-02",
      lines: [
        { id: "x", qty: 1, net: 200 },
        { id: "x", qty: 3, net: 300 },
      ],
    },
    {
      kind: "Purchase",
      party: "p",
      date: "2026-04-01",
      lines: [{ id: "x", qty: 1, net: 200 }],
    },
    { kind: "Sale", id: "s", paid: 0, total: 10 },
  ];
  assert.equal(reorderPlan(b, "")[0].offer.price, 125);
  b.fulfilment = {
    notes: [
      { id: "s", note: "latest" },
      { id: "s", note: "old" },
    ],
  };
  assert.equal(bankLogic.collections(b)[0].last.note, "latest");
});

test("parseStatement handles Indian bank preamble/footer, DD/MM/YY, DD-MMM-YYYY, and Debit(INR)/Credit(INR)", () => {
  const raw = [
    "Account Statement - Example Bank",
    "Customer: Demo Store",
    "",
    "Txn Date,Narration,Chq/Ref No,Debit(INR),Credit(INR)",
    '01/03/25,UPI Settlement,REF100,,"1,250.50"',
    "05-Mar-2025,Bank Charges,REF101,50.00,",
    "Total,, ,50.00,1250.50",
  ].join("\n");
  const rows = bankLogic.parseStatement(raw);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].date, "2025-03-01");
  assert.equal(rows[0].amount, 125050);
  assert.equal(rows[1].date, "2025-03-05");
  assert.equal(rows[1].amount, -5000);
});

test("bankAction removeImport undoes unmatched batch and blocks matched batch", () => {
  const raw =
    "Date,Description,Reference,Debit,Credit\n01/03/2025,Deposit,R1,,500\n02/03/2025,Fee,R2,10,";
  let b = runBank(company(), "import", { raw, file: "batch.csv" });
  const batchId = b.finance.banking.imports[0].batch;
  assert.equal(b.finance.banking.rows.length, 2);
  const removed = runBank(b, "removeImport", { batch: batchId });
  assert.equal(removed.finance.banking.rows.length, 0);
  assert.equal(removed.finance.banking.imports.length, 0);

  let m = runBank(b, "transfer", {
    from: "UPI",
    to: "Bank",
    amount: 50000,
    note: "Dep",
  });
  const rep = bankLogic.bankReport(m, "Bank");
  m = runBank(m, "match", {
    row: rep.statement[0].id,
    entry: rep.ledger[0].id,
    amount: 50000,
  });
  assert.throws(() => runBank(m, "removeImport", { batch: batchId }), /Unmatch|matched|reconciled|Undo/i);
});

test("Bank cheque clearance succeeds while a cash shift is open", () => {
  let b = company();
  b = {
    ...b,
    shifts: [{ id: "sh1", user: "Owner", status: "Open", opened: Date.now(), opening: 0 }],
  };
  b = runBank(b, "cheque", {
    direction: "Received",
    party: "p",
    number: "CHQ-77",
    amount: 40000,
  });
  const chqId = b.finance.banking.cheques[0].id;
  b = runBank(b, "resolve", { id: chqId, status: "Cleared" });
  assert.equal(bankLogic.bankReport(b, "Bank").closing, 40000);
});

test("GSTR-1 UQC aliases, natural doc_issue sort, gstFixes, excludeFlagged, and legacy pre-May-2025", () => {
  let b = gstDemo();
  b.items[0].unit = "PKT";
  b.items[0].hsn = "8518";
  b = record(b, "Sale", { date: "2025-04-02", party: "p", place: "14" });
  b.docs[0].no = "INV-10";
  b = record(b, "Sale", { date: "2025-04-03", party: "p", place: "14" });
  b.docs[0].no = "INV-2";
  // Legacy format pre-May-2025 succeeds
  const pre = gstr1(b, "2025-04", "legacy");
  assert.ok(pre.json);
  assert.equal(pre.json.hsn.hsn_b2b[0].uqc, "PAC");
  const docEntries = pre.json.doc_issue.doc_det[0].docs;
  assert.equal(docEntries[0].from, "INV-2");
  assert.equal(docEntries[1].from, "INV-10");

  // gstFixes overrides invalid GSTIN without altering document
  b.docs[0].person = { ...b.docs[0].person, gst: "14BBBBB0000B1Z1" };
  assert.equal(gstr1(b, "2025-04", "legacy").json, null);
  const flagged = gstr1(b, "2025-04", "legacy", {}, true);
  assert.ok(flagged.json);
  assert.equal(flagged.excluded.length, 1);

  b = act(b, {
    type: "gstFix",
    id: b.docs[0].id,
    gst: "14BBBBB0000B1Z0",
    lineFixes: [{ index: 0, hsn: "851810", unit: "BOTTLE" }],
  });
  const fixed = gstr1(b, "2025-04", "legacy");
  assert.ok(fixed.json);
  assert.equal(b.docs[0].person.gst, "14BBBBB0000B1Z1");
  assert.ok(fixed.json.hsn.hsn_b2b.some((r) => r.uqc === "BTL" && r.hsn_sc === "851810"));
});

test("Migration fixes: reserve non-poisoning, GSTIN checksum, DD/MM/YYYY expiry, ₹/comma numbers, warehouse mapping", () => {
  let b = company();
  b = {
    ...b,
    distribution: { sites: [{ id: "W1", name: "North Store" }], rules: [], transfers: [] },
  };
  const itemsRes = bankLogic.preview(b, "items", [
    ["Item Name", "Item Code", "Selling Price", "Stock", "Warehouse", "Expiry"],
    ["Widget A", "DUP-1", "₹1,250.50", "5", "North Store", "15/06/2028"],
    ["Widget B", "DUP-1", "500", "2", "North Store", "20/06/2028"],
    ["Widget C", "UNIQ-1", "500", "2", "Unknown Site", ""],
  ]);
  assert.equal(itemsRes.records[0].price, 125050);
  assert.equal(itemsRes.records[0].locations.W1, 5);
  assert.equal(itemsRes.errors.length, 2);
  assert.equal(itemsRes.errors[0][0], 3);
  assert.match(itemsRes.errors[1][1], /warehouse/i);

  const partyRes = bankLogic.preview(b, "parties", [
    ["Party name", "Party type", "GSTIN"],
    ["Good Co", "customer", "14BBBBB0000B1Z0"],
    ["Bad Co", "customer", "14BBBBB0000B1Z1"],
  ]);
  assert.equal(partyRes.records.length, 1);
  assert.equal(partyRes.errors.length, 1);
  assert.match(partyRes.errors[0][1], /checksum/i);
});

