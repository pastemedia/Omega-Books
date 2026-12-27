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
const { balances } = require("./app/logic.cjs");
function creditBooks() {
  let b = {
    ...db,
    parties: [
      { id: "A", name: "Customer" },
      { id: "B", name: "Other" },
    ],
  };
  for (const kind of ["Sale", "Sale", "Purchase"])
    b = post(b, {
      ...blank(kind),
      lines: x.lines,
      method: "Credit",
      party: "A",
    });
  return b;
}
test("partial receipt spans invoices oldest first without editing the issued documents", () => {
  const b = creditBooks(),
    [purchase, second, first] = b.docs;
  const next = post(b, { ...blank("Receipt"), amount: 150, party: "A" });
  const due = balances(next.docs);
  assert.equal(due.get(first.id), 0);
  assert.equal(due.get(second.id), 8600);
  assert.equal(due.get(purchase.id), 11800);
  assert.equal(first.paid, 0);
  assert.deepEqual(
    next.docs[0].allocations.map((a) => a.amount),
    [11800, 3200],
  );
});
test("explicit targets reject cross-party, wrong kind, overpayment and backdating", () => {
  const b = creditBooks(),
    [purchase, second] = b.docs,
    payment = {
      ...blank("Receipt"),
      party: "A",
      amount: 50,
      target: second.id,
    };
  for (const change of [
    { party: "B" },
    { target: purchase.id },
    { amount: 119 },
    { date: "2000-01-01" },
    { method: "Credit" },
  ])
    assert.throws(() => post(b, { ...payment, ...change }));
  assert.equal(balances(post(b, payment).docs).get(second.id), 6800);
});
test("supplier settlement and unallocated payment", () => {
  const b = creditBooks(),
    [purchase] = b.docs;
  const n = post(b, { ...blank("Supplier payment"), party: "A", amount: 118 });
  assert.equal(balances(n.docs).get(purchase.id), 0);
  assert.deepEqual(
    post(b, { ...blank("Receipt"), party: "A", amount: 25, target: "advance" })
      .docs[0].allocations,
    [],
  );
});
test("production costs include wastage, ledger reconciles and failed runs do not consume material", () => {
  const { stockHistory } = require("./app/logic.cjs");
  const company = {
    ...db,
    items: [
      { ...db.items[0], cost: 125 },
      { ...db.items[1], cost: 500, stock: 1 },
    ],
  };
  const build = {
    ...blank("Production"),
    lines: [{ ...company.items[1], qty: 2 }],
    waste: 10,
  };
  const next = post(company, build);
  assert.equal(next.docs[0].total, 1375);
  assert.equal(next.items[1].cost, 625);
  assert.equal(next.items[0].stock, 19);
  assert.deepEqual(
    stockHistory(next.items[0], next.docs).map((row) => row[4]),
    [19, 30],
  );
  assert.throws(() => post(company, { ...build, waste: 250 }));
  assert.equal(company.items[0].stock, 30);
});
test("purchase cost averages opening value and discounted net amount", () => {
  const company = { ...db, items: [{ ...db.items[0], cost: 1000 }] };
  const n = post(company, {
    ...blank("Purchase"),
    lines: [{ ...company.items[0], qty: 10, price: 2000 }],
    discount: 20,
  });
  assert.equal(n.items[0].cost, 1200);
  assert.equal(n.items[0].stock, 40);
});
const {
  orderAction,
  splitOrder,
  kitchenChanges,
  guardTable,
} = require("./app/logic.cjs");
const dine = {
  ...blank(),
  table: "Table 1",
  lines: [{ ...db.items[0], qty: 3 }],
};
const act = (type, order = dine, extra = {}) => ({
  type,
  order,
  now: Date.now(),
  id: crypto.randomUUID(),
  ...extra,
});
test("kitchen deltas, duplicate ticket rejection and cancellation", () => {
  const first = orderAction(db, act("ticket"));
  assert.equal(first.docs[0].lines[0].qty, 3);
  assert.throws(
    () => orderAction(first, act("ticket", first.held[0])),
    /No kitchen changes/,
  );
  const updated = { ...first.held[0], lines: [{ ...dine.lines[0], qty: 1 }] };
  const second = orderAction(first, act("ticket", updated));
  assert.equal(second.docs[0].lines[0].qty, 2);
  assert.equal(second.docs[0].lines[0].cancel, true);
  const third = orderAction(
    second,
    act("void", second.held[0], { reason: "guest left" }),
  );
  assert.equal(third.held.length, 0);
  assert.equal(third.items[0].stock, 30);
  assert.equal(third.docs[0].lines[0].cancel, true);
  assert.equal(third.docs[0].note, "guest left");
});
test("split discounted sale reconciles totals, invoice IDs and inventory without duplicate kitchen tickets", () => {
  const draft = { ...dine, discount: 30 };
  const first = orderAction(db, act("ticket", draft));
  const split = orderAction(
    first,
    act("split", first.held[0], { counts: { a: 1 }, method: "Card" }),
  );
  assert.equal(split.held[0].lines[0].qty, 2);
  assert.equal(split.docs[0].total, 10620);
  assert.equal(split.items[0].stock, 29);
  assert.deepEqual(kitchenChanges(split.held[0]), []);
  const final = post(split, split.held[0]);
  assert.equal(final.held.length, 0);
  assert.equal(final.items[0].stock, 27);
  assert.equal(
    final.docs[0].total + final.docs[1].total,
    calculate(draft, db.settings).total,
  );
  assert.notEqual(final.docs[0].no, final.docs[1].no);
});
test("empty, excessive and full-order splits cannot post", () => {
  for (const qty of [-1, 0, 3, 4])
    assert.throws(() => splitOrder(db, dine, { a: qty }));
});
test("table transfer refuses collisions and releases old table", () => {
  const first = orderAction(db, act("ticket"));
  assert.throws(() => guardTable(first, { ...dine, id: "another" }));
  const moved = orderAction(
    first,
    act("move", first.held[0], { to: "Table 2" }),
  );
  assert.equal(moved.held[0].table, "Table 2");
  guardTable(moved, { ...dine, id: "another" });
  assert.throws(() => orderAction(moved, act("move", dine, { to: "Table 2" })));
});
test("distinct orders cannot move to an occupied table", () => {
  const order = orderAction(db, act("ticket"));
  const another = orderAction(
    order,
    act("ticket", { ...dine, table: "Table 2", id: "guest2" }),
  );
  assert.throws(
    () => orderAction(another, act("move", another.held[0], { to: "Table 1" })),
    /occupied/,
  );
});
test("a kitchen instruction edit cancels and replaces the prior line", () => {
  const changes = kitchenChanges({
    ...dine,
    sent: dine.lines,
    lines: [{ ...dine.lines[0], instruction: "No salt" }],
  });
  assert.deepEqual(
    changes.map((l) => l.cancel),
    [true, false],
  );
  assert.equal(changes[1].instruction, "No salt");
});
test("net tender splits exclude change and nonfinancial records", () => {
  const { tenderTotals } = require("./app/logic.cjs");
  const n = post(db, { ...x, paid: 120, secondary: "Card", second: 50 });
  assert.deepEqual(
    tenderTotals([
      ...n.docs,
      { kind: "Expense", paid: 800, method: "Cash" },
      { kind: "KOT", paid: 700, method: "Cash" },
    ]),
    { Cash: 6000, Card: 5000, Bank: 0, UPI: 0 },
  );
  assert.throws(() => post(db, { ...x, secondary: "Cash", second: 50 }));
});
const { rupeeWords, printOptions, updateProfile } = require("./app/logic.cjs");
test("amount in words preserves paise and Indian digit grouping", () => {
  assert.equal(rupeeWords(0), "Zero Rupees Only");
  assert.equal(rupeeWords(101), "One Rupee and One Paisa Only");
  assert.equal(
    rupeeWords(1234567890),
    "One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Rupees and Ninety Paise Only",
  );
});
test("print defaults remain independent across document types and paper sizes", () => {
  const original = { paper: "A5", template: "Modern" };
  const first = updateProfile(original, "Sale", {
    ...printOptions(original, "Sale", "58 mm"),
    fontSize: 11,
    template: "Retail POS",
  });
  const second = updateProfile(first, "Sale", {
    ...printOptions(first, "Sale", "A4"),
    color: "#116699",
  });
  assert.equal(printOptions(second, "Sale").paper, "A4");
  assert.equal(printOptions(second, "Sale", "58 mm").fontSize, 11);
  assert.equal(printOptions(second, "Sale", "58 mm").template, "Retail POS");
  assert.equal(printOptions(second, "Quotation").paper, "A5");
  assert.equal(printOptions(second, "KOT").template, "Kitchen ticket");
  assert.equal(printOptions(second, "KOT").paper, "80 mm");
  assert.equal(original.printProfiles, undefined);
});
const { distribute, available, reprice } = require("./app/logic.cjs");
const site = distribute(db, { type: "site", name: "Factory" });
const move = {
  type: "transfer",
  item: "a",
  qty: 10.125,
  from: "",
  to: "W1",
  date: "2026-06-01",
};
const factory = distribute(site, move);
test("transfers conserve total stock and leave source snapshots unchanged", () => {
  assert.equal(available(site.items[0]), 30);
  assert.equal(available(factory.items[0]), 19.875);
  assert.equal(factory.items[0].stock, 30);
  const second = distribute(factory, { type: "site", name: "Store" });
  const third = distribute(second, { ...move, from: "W1", to: "W2" });
  assert.equal(available(third.items[0], "W2"), 10.125);
  assert.equal(
    available(distribute(third, { ...move, from: "W2", to: "" }).items[0]),
    30,
  );
  assert.equal(third.docs.length, 0);
});
test("warehouse controls reject duplicate, overdrawn, locked and malformed transfers", () => {
  assert.throws(() => distribute(site, { type: "site", name: " factory " }));
  for (const patch of [
    { qty: -1 },
    { qty: 31 },
    { qty: 0.0001 },
    { to: "" },
    { to: "W9" },
  ])
    assert.throws(() => distribute(site, { ...move, ...patch }));
  assert.throws(
    () => distribute({ ...site, finance: { lock: move.date } }, move),
    /closed/,
  );
});
test("sales, returns, purchases and manufacturing respect warehouse availability", () => {
  const doc = (kind, qty, i = 0) => ({
    ...blank(kind),
    site: "W1",
    lines: [{ ...db.items[i], qty }],
  });
  assert.throws(() => post(factory, doc("Sale", 11)), /Insufficient/);
  assert.throws(
    () => post(factory, { ...doc("Sale", 20), site: "" }),
    /Insufficient/,
  );
  const sold = post(factory, doc("Sale", 2));
  assert.equal(available(sold.items[0], "W1"), 8.125);
  const returned = post(sold, doc("Sales return", 2));
  const made = post(returned, doc("Production", 2, 1));
  assert.equal(available(made.items[0], "W1"), 0.125);
  assert.equal(available(made.items[1], "W1"), 2);
  const bought = post(made, doc("Purchase", 5));
  assert.equal(available(bought.items[0], "W1"), 5.125);
  assert.equal(available(bought.items[0]), 19.875);
});
test("quantity breaks, customer priority, manual overrides and retail fallback", () => {
  let d = { ...db, parties: [{ id: "customer" }] };
  for (const [min, price, party] of [
    [5, 8000, ""],
    [10, 7000, ""],
    [2, 6500, "customer"],
  ])
    d = distribute(d, { type: "rate", item: "a", party, min, price });
  const bill = (qty, party = "", l = x.lines[0]) =>
    reprice(d, { ...x, party, lines: [{ ...l, qty }] }).lines[0];
  assert.equal(bill(5).price, 8000);
  assert.equal(bill(10).price, 7000);
  const customer = bill(10, "customer");
  assert.equal(customer.price, 6500);
  assert.equal(bill(1, "", customer).price, 10000);
  assert.equal(
    bill(20, "", { ...customer, manualPrice: true, price: 5000 }).price,
    5000,
  );
  d = distribute(d, { ...d.distribution.rules[0], type: "remove" });
  assert.equal(bill(10, "customer").price, 7000);
});
const { lotQty, unassigned } = require("./app/logic.cjs");
const assign = {
  type: "track",
  item: "a",
  site: "",
  mode: "Batch",
  qty: 20,
  batch: "P1",
  expiry: "2030-01-01",
  date: "2026-01-01",
};
const tracked = distribute(site, assign);
const counted = {
  ...assign,
  type: "count",
  id: "check1",
  qty: 17,
  time: 1,
  note: "Verified",
};
test("batch allocation, transfer, expiry and depletion", () => {
  assert.equal(unassigned(tracked.items[0], ""), 10);
  assert.throws(() => distribute(tracked, assign));
  const moved = distribute(tracked, { ...move, batch: "P1", qty: 10 });
  assert.equal(lotQty(moved.items[0], "W1", "P1"), 10);
  const sale = {
    ...x,
    site: "W1",
    date: "2026-02-01",
    lines: [{ ...x.lines[0], batch: "P1", qty: 10 }],
  };
  assert.throws(() => post(moved, { ...sale, date: "2030-01-02" }), /Expired/);
  assert.throws(() =>
    post(moved, { ...sale, lines: [{ ...sale.lines[0], batch: "bad" }] }),
  );
  const posted = post(moved, sale);
  assert.equal(posted.docs[0].lines[0].expiry, "2030-01-01");
  assert.equal(lotQty(posted.items[0], "W1", "P1"), 0);
  assert.equal(unassigned(posted.items[0], ""), 10);
});
test("physical count creates one adjustment only for variance and respects locks", () => {
  assert.throws(() => distribute(tracked, counted), /Assign/);
  const all = distribute(tracked, { ...assign, qty: 10, batch: "P2" });
  const countedDb = distribute(all, counted);
  assert.equal(countedDb.items[0].stock, 27);
  assert.equal(countedDb.docs[0].kind, "Adjustment");
  assert.equal(countedDb.distribution.counts[0].delta, -3);
  assert.throws(() => distribute(countedDb, counted));
  assert.throws(() =>
    distribute({ ...all, finance: { lock: assign.date } }, counted),
  );
  assert.equal(
    distribute(countedDb, { ...counted, id: "next" }).docs.length,
    1,
  );
});
test("serial uniqueness across locations, quantities and returns", () => {
  const serial = distribute(site, {
    ...assign,
    mode: "Serial",
    qty: 2,
    serials: "A,B",
  });
  const moved = distribute(serial, { ...move, serials: "B", qty: 1 });
  assert.throws(() =>
    distribute(moved, { ...assign, mode: "Serial", qty: 1, serials: "B" }),
  );
  const sale = {
    ...x,
    date: assign.date,
    lines: [{ ...x.lines[0], serials: "A" }],
  };
  assert.throws(() =>
    post(moved, { ...sale, lines: [{ ...sale.lines[0], qty: 2 }] }),
  );
  const sold = post(moved, sale);
  assert.throws(() => post(sold, { ...sale, id: "other" }));
  const returned = post(sold, { ...sale, id: "return", kind: "Sales return" });
  assert.equal(lotQty(returned.items[0], "", "A"), 1);
});
const { shiftAction, reconcile, guardShift } = require("./app/logic.cjs");
test("shift reconciles cash split, change, returns, expenses, transfers and freezes history", () => {
  let d = shiftAction(
    post(db, x),
    { type: "open", amount: 5000 },
    "A",
    "Cashier",
    1,
  );
  d = post(d, { ...x, id: "new", paid: 150, second: 18, secondary: "UPI" });
  d = post(d, { ...blank("Sales return"), lines: x.lines });
  d = post(d, { ...blank("Expense"), amount: 10 });
  d = shiftAction(
    d,
    { type: "in", amount: 4000, note: "Float" },
    "A",
    "Cashier",
    2,
  );
  d = shiftAction(
    d,
    { type: "out", amount: 500, note: "Drop" },
    "A",
    "Cashier",
    3,
  );
  let r = reconcile(d, d.shifts[0]);
  assert.equal(r.expected, 5700);
  assert.equal(r.tenders.UPI, 1800);
  assert.equal(r.sales, 0);
  assert.equal(r.docs.length, 3);
  assert.throws(() =>
    shiftAction(d, { type: "close", amount: 5600 }, "A", "Cashier"),
  );
  d = shiftAction(
    d,
    { type: "close", amount: 5600, note: "Short" },
    "A",
    "Cashier",
    4,
  );
  d = post(d, { ...x, id: "later" });
  assert.equal(reconcile(d, d.shifts[0]).variance, -100);
});
test("cashier ownership, duplicate opens, invalid moves and owner recovery", () => {
  const d = shiftAction(db, { type: "open", amount: 100 }, "A", "Cashier");
  assert.throws(() => guardShift(d, "B", "Sale"));
  assert.throws(() =>
    shiftAction(d, { type: "open", amount: 100 }, "A", "Cashier"),
  );
  for (const amount of [-1, 0, 101, 0.1])
    assert.throws(() =>
      shiftAction(d, { type: "out", amount, note: "Drop" }, "A", "Cashier"),
    );
  const close = { type: "close", amount: 100, note: "Recovery" };
  assert.throws(() => shiftAction(d, close, "B", "Cashier"));
  assert.equal(shiftAction(d, close, "B", "Owner").shifts[0].closedBy, "B");
});
const {
  rewardAction,
  rewardBalance,
  giftBalance,
  quote,
  voucher,
  tenderTotals,
} = require("./app/logic.cjs");
const enrolled = rewardAction(
  { ...db, parties: [{ id: "P", name: "Party" }] },
  { type: "member", party: "P", rate: 1000, step: 1000, active: true },
  "A",
);
const memberSale = { ...x, party: "P" };
test("membership, point redemption, partial and full linked reversals", () => {
  const first = post(enrolled, memberSale);
  assert.equal(rewardBalance(first, "P"), 9);
  const second = post(first, {
    ...memberSale,
    id: "next",
    points: 8,
    lines: [{ ...x.lines[0], qty: 2 }],
  });
  assert.equal(second.docs[0].net, 17200);
  assert.equal(rewardBalance(second, "P"), 18);
  const back = {
    ...blank("Sales return"),
    party: "P",
    rewardSource: "next",
    lines: x.lines,
    discount: 14,
  };
  const partial = post(second, back);
  const full = post(partial, { ...back, id: "again" });
  assert.equal(rewardBalance(full, "P"), 9);
  assert.throws(() => post(full, { ...back, id: "extra" }));
  assert.throws(() => post(first, { ...memberSale, id: "bad", points: 10 }));
});
test("coupon minimum and final usage rechecked on held draft", () => {
  const c = rewardAction(
    enrolled,
    {
      type: "coupon",
      code: "SAVE",
      percent: true,
      amount: 1000,
      min: 9000,
      limit: 1,
    },
    "A",
  );
  const sale = { ...memberSale, coupon: "save" };
  assert.equal(quote(c, sale).net, 8100);
  assert.throws(() => quote(c, { ...sale, discount: 1 }));
  assert.throws(() => post(post(c, sale), { ...sale, id: "held" }));
  assert.throws(() =>
    post(rewardAction(c, { type: "disable", code: "SAVE" }, "A"), sale),
  );
});
test("gift issuance creates liability, redemption preserves tax and excludes voucher from drawer cash", () => {
  const d = rewardAction(
    db,
    { type: "gift", code: "TEST-1", amount: 15000, method: "Cash" },
    "A",
  );
  const sale = { ...x, giftCode: "test-1" };
  const first = post(d, sale);
  assert.equal(first.docs[0].tax, 1800);
  assert.equal(giftBalance(first, "TEST-1"), 3200);
  const second = post(first, { ...sale, id: "two", paid: 100, second: 20 });
  assert.equal(second.docs[0].change, 1400);
  assert.equal(giftBalance(second, "TEST-1"), 0);
  assert.equal(tenderTotals(second.docs).Cash, 21600);
  assert.equal(tenderTotals(second.docs).UPI, 2000);
  assert.equal(
    second.docs
      .flatMap(voucher)
      .filter((l) => l.account === "Gift vouchers")
      .reduce((s, l) => s + l.amount, 0),
    0,
  );
  assert.throws(() => post(second, { ...sale, id: "three" }));
  assert.throws(() =>
    rewardAction(
      d,
      { type: "gift", code: "test-1", amount: 100, method: "Cash" },
      "A",
    ),
  );
});
test("Designer saves multiple paper drafts without changing other document defaults", () => {
  const { applyLayouts } = require("./app/logic.cjs");
  const settings = { paper: "A4" };
  const roll = {
    ...printOptions(settings, "Sale", "58 mm"),
    message: "Thanks",
  };
  const sale = printOptions(settings, "Sale", "A5");
  const quote = {
    ...printOptions(settings, "Quotation", "80 mm"),
    header: "Centered",
  };
  const saved = applyLayouts(
    settings,
    { Sale: { "58 mm": roll }, Quotation: { "80 mm": quote } },
    "Sale",
    sale,
  );
  assert.equal(printOptions(saved, "Sale").paper, "A5");
  assert.equal(printOptions(saved, "Quotation").paper, "A4");
  assert.equal(printOptions(saved, "Quotation", "80 mm").header, "Centered");
  assert.equal(printOptions(saved, "Sale", "58 mm").message, "Thanks");
  assert.equal(settings.printProfiles, undefined);
});

test("Document sequences advance past missing numbers and reset in April", () => {
  const b = post(db, { ...x, date: "2026-03-30" });
  b.docs[0].no = "INV-2025-0002";
  const sale = post(b, { ...x, id: "later", date: "2026-03-31" });
  assert.equal(sale.docs[0].no, "INV-2025-0003");
  assert.equal(
    post(sale, { ...x, id: "next", date: "2026-04-01" }).docs[0].no,
    "INV-2026-0001",
  );
});
test("Multi-line stock updates leave original inventory intact on success and failure", () => {
  const lines = Array.from({ length: 10 }, () => ({ ...x.lines[0] }));
  const result = post(db, { ...x, lines });
  assert.equal(result.items[0].stock, 20);
  assert.equal(db.items[0].stock, 30);
  assert.throws(
    () => post(db, { ...x, lines: [...lines, { ...lines[0], qty: 21 }] }),
    /Insufficient/,
  );
  assert.equal(db.items[0].stock, 30);
});

test("money formats negatives cleanly", () => {
  const { money } = require("./app/logic.cjs");
  assert.equal(money(-50000), "-₹500");
  assert.equal(money(-12345), "-₹123.45");
});

test("applyLayouts skips empty or reverted draft objects safely", () => {
  const { applyLayouts } = require("./app/logic.cjs");
  const settings = { paper: "A4" };
  const sale = printOptions(settings, "Sale", "A5");
  const saved = applyLayouts(
    settings,
    { Sale: {}, Quotation: { "80 mm": undefined } },
    "Sale",
    sale,
  );
  assert.equal(printOptions(saved, "Sale").paper, "A5");
  assert.equal(saved.printProfiles.Quotation, undefined);
});

test("splitOrder splits duplicate-item batch lines using index keys", () => {
  const { splitOrder } = require("./app/logic.cjs");
  const b = structuredClone(db);
  b.items[0].stock = 10;
  const order = {
    ...blank("Sale"),
    id: "dup-order",
    lines: [
      { ...b.items[0], qty: 2, batch: "B1" },
      { ...b.items[0], qty: 3, batch: "B2" },
    ],
  };
  const { bill, remaining } = splitOrder(b, order, { "0": 1, "1": 2 });
  assert.equal(bill.lines.length, 2);
  assert.equal(bill.lines[0].qty, 1);
  assert.equal(bill.lines[0].batch, "B1");
  assert.equal(bill.lines[1].qty, 2);
  assert.equal(bill.lines[1].batch, "B2");
  assert.equal(remaining.lines[0].qty, 1);
  assert.equal(remaining.lines[1].qty, 1);
});

test("distribute replaces edited price rule and renames warehouse", () => {
  const { distribute } = require("./app/logic.cjs");
  let b = distribute(structuredClone(db), { type: "site", name: "Depot A" });
  assert.equal(b.distribution.sites[0].name, "Depot A");
  b = distribute(b, {
    type: "renameWarehouse",
    id: b.distribution.sites[0].id,
    name: "Depot North",
  });
  assert.equal(b.distribution.sites[0].name, "Depot North");
  const first = {
    item: b.items[0].id,
    party: "",
    min: 5,
    price: 18000,
  };
  b = distribute(b, { type: "rate", ...first });
  assert.equal(b.distribution.rules.length, 1);
  b = distribute(b, {
    type: "rate",
    item: first.item,
    party: "",
    min: 10,
    price: 16000,
    replace: first,
  });
  assert.equal(b.distribution.rules.length, 1);
  assert.equal(b.distribution.rules[0].min, 10);
  assert.equal(b.distribution.rules[0].price, 16000);
});

test("buyingAction bill override stores receiptNet and posts variance to Inventory variance", () => {
  const { buyingAction, voucher } = require("./app/logic.cjs");
  let b = structuredClone(db);
  b.parties = [{ id: "sup1", name: "Supplier One", type: "Supplier", gst: "" }];
  b.settings.tax = "Regular";
  const po = post(b, {
    ...blank("Purchase order"),
    party: "sup1",
    date: "2026-04-01",
    lines: [{ ...b.items[0], price: 10000, rate: 18, qty: 2 }],
  });
  const poDoc = po.docs[0];
  let state = buyingAction(po, { type: "approve", id: poDoc.id }, "Owner", "Owner");
  state = buyingAction(
    state,
    { type: "receive", id: poDoc.id, date: "2026-04-02", rows: { 0: { qty: 2 } } },
    "Owner",
    "Owner",
  );
  const grn = state.docs[0];
  assert.equal(grn.kind, "Goods receipt");
  state = buyingAction(
    state,
    {
      type: "bill",
      id: grn.id,
      date: "2026-04-03",
      ref: "BILL-VAR-1",
      prices: [12000],
    },
    "Owner",
    "Owner",
  );
  const bill = state.docs[0];
  assert.equal(bill.kind, "Purchase");
  assert.equal(bill.receiptNet, grn.net);
  assert.equal(bill.net, 24000);
  const lines = voucher(bill);
  assert.ok(lines.some((l) => l.account === "Inventory variance" && l.amount === 4000));
  assert.ok(lines.some((l) => l.account === "Goods received not invoiced" && l.amount === 20000));
  assert.equal(
    lines.reduce((s, l) => s + l.amount, 0),
    0,
  );
});

