var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// model.ts
var model_exports = {};
__export(model_exports, {
  activeShift: () => activeShift,
  advanceLeft: () => advanceLeft,
  available: () => available,
  balances: () => balances,
  blank: () => blank,
  books: () => books,
  buyingAction: () => buyingAction,
  calculate: () => calculate,
  cash: () => cash,
  chart: () => chart,
  collections: () => collections,
  couponUses: () => couponUses,
  date: () => date,
  diningTable: () => diningTable,
  dispatchDraft: () => dispatchDraft,
  distribute: () => distribute,
  financeAction: () => financeAction,
  fresh: () => fresh,
  fulfil: () => fulfil,
  giftBalance: () => giftBalance,
  groups: () => groups,
  gstWorking: () => gstWorking,
  guardShift: () => guardShift,
  guardTable: () => guardTable,
  jobAction: () => jobAction,
  kitchenChanges: () => kitchenChanges,
  lotQty: () => lotQty,
  materialPlan: () => materialPlan,
  money: () => money,
  openDate: () => openDate,
  orderAction: () => orderAction,
  orderStatus: () => orderStatus,
  paise: () => paise,
  payable: () => payable,
  post: () => post,
  printOptions: () => printOptions,
  printPapers: () => printPapers,
  printThemes: () => printThemes,
  productMargins: () => productMargins,
  production: () => production,
  quote: () => quote,
  reconcile: () => reconcile,
  reorderPlan: () => reorderPlan,
  reprice: () => reprice,
  rewardAction: () => rewardAction,
  rewardBalance: () => rewardBalance,
  rupeeWords: () => rupeeWords,
  salesProgress: () => salesProgress,
  shiftAction: () => shiftAction,
  splitOrder: () => splitOrder,
  stockHistory: () => stockHistory,
  sum: () => sum,
  supplierPrices: () => supplierPrices,
  taxKeys: () => taxKeys,
  tenderTotals: () => tenderTotals,
  tier: () => tier,
  types: () => types,
  uid: () => uid,
  unassigned: () => unassigned,
  updateProfile: () => updateProfile,
  validDay: () => validDay,
  validateFinance: () => validateFinance,
  voucher: () => voucher,
  warehouses: () => warehouses
});
module.exports = __toCommonJS(model_exports);

// finance.ts
var taxKeys = ["cgst", "sgst", "igst"];
var groups = ["Assets", "Liabilities", "Equity", "Income", "Expenses"];
var builtins = {
  Assets: [
    "Cash",
    "Bank",
    "UPI",
    "Card",
    "Receivables",
    "Supplier advances",
    "Inventory",
    "Work in progress",
    "Fixed assets",
    ...taxKeys.map((k) => "Input " + k.toUpperCase())
  ],
  Liabilities: [
    "Payables",
    "Customer advances",
    "Gift vouchers",
    "Goods received not invoiced",
    "Loans",
    "Accrued expenses",
    ...taxKeys.map((k) => "Output " + k.toUpperCase())
  ],
  Equity: ["Capital", "Drawings", "Opening reserves"],
  Income: ["Sales", "Sales returns", "Other income"],
  Expenses: [
    "Cost of goods sold",
    "Purchased services",
    "Operating expenses",
    "Inventory variance",
    "Production losses",
    "Depreciation",
    "Bank charges",
    "Rent",
    "Salaries"
  ]
};
function chart(db) {
  return new Map([
    ...Object.entries(builtins).flatMap(
      ([g, list]) => list.map((n) => [n, g])
    ),
    ...(db.finance?.accounts || []).map((a) => [a.name, a.group])
  ]);
}
var total = (a, fn) => a.reduce((n, v) => n + fn(v), 0);
var validDay = (d) => /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
function openDate(db, date2) {
  if (!validDay(date2)) throw Error("Enter a valid posting date");
  if (db.finance?.lock && date2 <= db.finance.lock)
    throw Error("Books closed through " + db.finance.lock);
}
function validateEntry(lines, accounts) {
  if (!Array.isArray(lines) || lines.length < 2 || lines.some(
    (l) => !accounts.has(l.account) || !Number.isSafeInteger(l.amount) || !l.amount
  ))
    throw Error("Choose an account and enter one nonzero amount on each line");
  if (new Set(lines.map((l) => l.account)).size < 2 || total(lines, (l) => l.amount) !== 0 || !Number.isSafeInteger(total(lines, (l) => Math.abs(l.amount))))
    throw Error("Debits and credits must balance across accounts");
}
function financeAction(db, op, user, now = Date.now()) {
  const f = { accounts: [], entries: [], reviews: {}, lock: "", ...db.finance };
  const accounts = chart(db);
  let audit = "";
  if (op.type === "account") {
    const name = op.name?.trim();
    if (!name || !groups.includes(op.group) || [...accounts.keys()].some((n) => n.toLowerCase() === name.toLowerCase()))
      throw Error("Enter a unique account name and group");
    f.accounts = [...f.accounts, { name, group: op.group }];
    audit = "New account \xB7 " + name;
  } else if (op.type === "lock") {
    if (op.date && !validDay(op.date)) throw Error("Invalid closing date");
    f.lock = op.date || "";
    audit = f.lock ? "Closed through " + f.lock : "Reopened books";
  } else if (op.type === "review") {
    const doc = db.docs.find(
      (d) => d.id === op.id && ["Purchase", "Purchase return"].includes(d.kind)
    );
    if (!doc || !["Pending", "Matched", "Excluded"].includes(op.status))
      throw Error("Choose a purchase and review status");
    openDate(db, doc.date);
    if (op.status !== "Pending" && !op.reference?.trim())
      throw Error("Enter evidence or the reason for exclusion");
    f.reviews = {
      ...f.reviews,
      [doc.id]: {
        status: op.status,
        reference: op.reference?.trim() || "",
        user,
        now
      }
    };
    audit = "GST review \xB7 " + doc.no + " \xB7 " + op.status;
  } else if (["journal", "reverse"].includes(op.type)) {
    openDate(db, op.date);
    const reversal = op.type === "reverse";
    const original = reversal && f.entries.find((e) => e.no === op.no);
    if (reversal && (!original || original.reverses || original.date > op.date || f.entries.some((e) => e.reverses === op.no)))
      throw Error(
        "Choose an unreversed journal and a date on or after the original"
      );
    if (!op.note?.trim()) throw Error("Enter a narration");
    const lines = reversal ? original.lines.map((l) => ({ ...l, amount: -l.amount })) : op.lines.map(({ account, amount }) => ({ account, amount }));
    validateEntry(lines, accounts);
    const no = "JV-" + String(f.entries.length + 1).padStart(5, "0");
    const entry = {
      no,
      date: op.date,
      note: op.note.trim(),
      user,
      now,
      lines,
      reverses: reversal ? original.no : ""
    };
    f.entries = [...f.entries, entry];
    audit = no + " \xB7 " + entry.note;
  } else throw Error("Unsupported accounting action");
  return { data: { ...db, finance: f, rev: db.rev + 1 }, audit };
}
function validateFinance(db) {
  if (db.finance === void 0) return;
  const f = db.finance;
  if (!Array.isArray(f?.entries) || !Array.isArray(f.accounts) || !f.reviews || f.lock && !validDay(f.lock) || f.accounts.some((a) => !groups.includes(a.group) || !a.name))
    throw Error("Invalid accounting backup");
  const accounts = chart(db);
  for (const e of f.entries) {
    if (!validDay(e.date) || !e.no) throw Error("Invalid journal");
    validateEntry(e.lines, accounts);
  }
}
var saleKinds = ["Sale", "Sales return"];
var purchaseKinds = ["Purchase", "Purchase return"];
function voucher(d) {
  const entries = [];
  function put(account, amount) {
    if (!Number.isSafeInteger(amount)) throw Error("Invalid amount in " + d.no);
    if (amount) entries.push({ account, amount });
  }
  const sale = saleKinds.includes(d.kind), purchase = purchaseKinds.includes(d.kind), sign = d.kind.endsWith("return") ? -1 : 1;
  function money2(dir) {
    const split = Math.round(100 * (d.second || 0));
    put(d.method, dir * (d.paid - split - (d.reward?.gift || 0)));
    if (d.reward?.gift) put("Gift vouchers", dir * d.reward.gift);
    put(d.secondary || "UPI", dir * split);
  }
  if (d.kind === "Advance applied") {
    put("Customer advances", d.total);
    put("Receivables", -d.total);
  } else if (d.kind === "Material issue") {
    put("Work in progress", d.total);
    put("Inventory", -d.total);
  } else if (d.kind === "Production costs") {
    put("Work in progress", d.total);
    put("Accrued expenses", -d.total);
  } else if (d.kind === "Finished goods") {
    put("Inventory", d.total);
    put("Work in progress", -d.total);
  } else if (d.kind === "Production scrap") {
    put("Production losses", d.total);
    put("Work in progress", -d.total);
  } else if (d.kind === "Goods receipt") {
    const services = total(d.lines, (l) => l.service ? l.net : 0);
    put("Inventory", d.net - services);
    put("Purchased services", services);
    put("Goods received not invoiced", -d.net);
  } else if (d.kind === "Gift issue") {
    money2(1);
    put("Gift vouchers", -d.total);
  } else if (sale || purchase) {
    money2(sale ? sign : -sign);
    put(
      sale ? "Receivables" : "Payables",
      (sale ? sign : -sign) * (d.total - d.paid)
    );
    for (const key of taxKeys)
      put(
        (sale ? "Output " : "Input ") + key.toUpperCase(),
        (sale ? -sign : sign) * d[key]
      );
    if (sale) {
      put(sign === 1 ? "Sales" : "Sales returns", -sign * d.net);
      const cost = total(
        d.lines,
        (l) => l.service ? 0 : Math.round((l.cost || 0) * l.qty)
      );
      put("Cost of goods sold", sign * cost);
      put("Inventory", -sign * cost);
    } else if (d.receiptId) {
      put("Goods received not invoiced", d.net);
    } else {
      const services = total(d.lines, (l) => l.service ? l.net : 0);
      put("Inventory", sign * (d.net - services));
      put("Purchased services", sign * services);
    }
  } else if (["Receipt", "Supplier payment"].includes(d.kind)) {
    const receipt = d.kind === "Receipt", dir = receipt ? 1 : -1;
    money2(dir);
    const matched = d.allocations ? total(d.allocations, (l) => l.amount) : d.total;
    put(receipt ? "Receivables" : "Payables", -dir * matched);
    put(
      receipt ? "Customer advances" : "Supplier advances",
      -dir * (d.total - matched)
    );
  } else if (d.kind === "Expense") {
    money2(-1);
    put("Operating expenses", d.total);
  } else if (d.kind === "Adjustment") {
    const change = total(
      d.lines,
      (l) => l.service ? 0 : Math.round((l.cost || 0) * l.qty)
    ) * (d.reduce ? -1 : 1);
    put("Inventory", change);
    put("Inventory variance", -change);
  }
  if (total(entries, (l) => l.amount) !== 0)
    throw Error("Unbalanced document " + d.no);
  return entries;
}
function books(db, from = "", to = "") {
  const accounts = chart(db), ledger = [], issues = [];
  const rows = new Map(
    [...accounts].map(([account, group2]) => [
      account,
      { account, group: group2, opening: 0, dr: 0, cr: 0, closing: 0 }
    ])
  );
  function add(source, lines) {
    for (const line of lines) {
      const row = rows.get(line.account);
      if (!row) throw Error("Unknown account on " + source.no);
      if (from && source.date < from) row.opening += line.amount;
      else {
        if (line.amount > 0) row.dr += line.amount;
        else row.cr -= line.amount;
        ledger.push({ ...source, ...line });
      }
      row.closing += line.amount;
    }
  }
  const docs = db.docs.filter((d) => !to || d.date <= to);
  for (const d of docs) {
    try {
      const lines = voucher(d);
      if (lines.some((l) => !accounts.has(l.account)))
        throw Error("Unknown payment method");
      add(
        {
          date: d.date,
          time: d.time,
          no: d.no,
          kind: d.kind,
          detail: d.person?.name || d.expenseCategory || d.note || "",
          id: d.id
        },
        lines
      );
      if (["Receipt", "Supplier payment"].includes(d.kind) && !d.allocations)
        issues.push([
          d.no,
          "Legacy payment without allocation. Check control balance."
        ]);
      if (saleKinds.includes(d.kind) && d.lines.some((l) => !l.service && !l.cost))
        issues.push([d.no, "Zero or missing stock cost. Check gross margin."]);
    } catch (e) {
      issues.push([d.no, "Excluded \xB7 " + e.message]);
    }
  }
  for (const j of db.finance?.entries || []) {
    if (to && j.date > to) continue;
    add(
      {
        date: j.date,
        time: j.now,
        no: j.no,
        kind: j.reverses ? "Reversal" : "Journal",
        detail: (j.reverses ? j.reverses + " \xB7 " : "") + j.note
      },
      j.lines
    );
  }
  ledger.sort((a, b) => a.date.localeCompare(b.date) || a.time - b.time);
  const trial = [...rows.values()].filter((r) => r.opening || r.dr || r.cr);
  const group = (g, fn) => total(
    trial.filter((r) => r.group === g),
    fn
  );
  const period = (r) => r.dr - r.cr, close = (r) => r.closing;
  const income = 0 - group("Income", period), expenses = group("Expenses", period), profit = income - expenses;
  const prior = 0 - group("Income", (r) => r.opening) - group("Expenses", (r) => r.opening);
  const assets = group("Assets", close), liabilities = 0 - group("Liabilities", close), equity = 0 - group("Equity", close) + profit + prior;
  const dr = total(trial, (r) => r.dr), cr = total(trial, (r) => r.cr);
  const stock = total(
    db.items,
    (i) => i.service ? 0 : Math.round(i.stock * i.cost)
  );
  const gap = docs.length === db.docs.length ? stock - rows.get("Inventory").closing : null;
  if (gap)
    issues.push([
      "Inventory",
      "Stock value differs from the ledger. Verify opening balances, manual edits and cost rounding."
    ]);
  for (const name of ["Cash", "Receivables", "Payables"])
    if (rows.get(name).closing * (name === "Payables" ? -1 : 1) < 0)
      issues.push([
        name,
        "Unexpected balance direction. Check opening entries, credits and settlements."
      ]);
  return {
    trial,
    rows,
    ledger,
    issues,
    dr,
    cr,
    income,
    expenses,
    profit,
    prior,
    assets,
    liabilities,
    equity,
    gap,
    stock
  };
}
function gstWorking(db, from = "", to = "") {
  const docs = db.docs.filter(
    (d) => [...saleKinds, ...purchaseKinds].includes(d.kind) && (!from || d.date >= from) && (!to || d.date <= to)
  );
  const outward = [], supplies = /* @__PURE__ */ new Map(), sources = /* @__PURE__ */ new Map();
  const summary = /* @__PURE__ */ new Map(), hsn = /* @__PURE__ */ new Map(), issues = [], checks = [];
  const amounts = { out: [0, 0, 0], input: [0, 0, 0], matched: [0, 0, 0] };
  for (const d of docs) {
    const sale = saleKinds.includes(d.kind), side = sale ? "Outward" : "Inward", sign = d.kind.endsWith("return") ? -1 : 1;
    const gst = d.person?.gst?.trim() || "", review = db.finance?.reviews?.[d.id] || { status: "Pending" };
    const segment = sale ? gst ? "B2B" : "B2C" : review.status;
    const scope = d.inter ? "Interstate" : "Intrastate";
    const key = [side, segment, scope, d.kind].join("|");
    if (!summary.has(key))
      summary.set(key, [side, segment, scope, d.kind, 0, 0, 0, 0, 0, 0]);
    const row = summary.get(key);
    row[4]++;
    row[5] += sign * d.net;
    row[9] += sign * d.total;
    taxKeys.forEach((k, i) => {
      row[6 + i] += sign * d[k];
      amounts[sale ? "out" : "input"][i] += sign * d[k];
      if (!sale && review.status === "Matched")
        amounts.matched[i] += sign * d[k];
    });
    if (!sale) checks.push({ d, review });
    const flag = (msg) => issues.push([d.no, d.date, msg]);
    if (!gst && !sale) flag("Missing supplier GSTIN");
    if (!d.place?.trim()) flag("Place of supply missing");
    if (!sale && !d.vendorRef?.trim()) flag("Supplier reference missing");
    if (!sale && d.vendorRef?.trim() && (gst || d.party)) {
      const ref = JSON.stringify([
        gst || d.party,
        d.vendorRef.trim().toUpperCase(),
        d.kind
      ]);
      if (sources.has(ref))
        flag("Possible duplicate supplier reference \xB7 " + sources.get(ref));
      else sources.set(ref, d.no);
    }
    if (d.kind.endsWith("return") && !d.sourceNo)
      flag("Verify original invoice for return");
    if (!d.tax && d.settings.tax === "Regular")
      flag("Classify nil, exempt or zero-rated supply manually");
    const regular = d.settings.tax === "Regular";
    const category = regular ? sale ? d.tax ? "Outward with GST" : "Outward without GST \xB7 review" : "Purchases \xB7 " + review.status : side + " \xB7 other scheme";
    if (!supplies.has(category))
      supplies.set(category, [category, 0, 0, 0, 0, 0, 0]);
    const section = supplies.get(category);
    for (const [i, k] of ["net", ...taxKeys, "tax", "total"].entries())
      section[i + 1] += sign * d[k];
    if (sale) {
      const rates = /* @__PURE__ */ new Map();
      for (const l of d.lines) {
        if (!rates.has(l.rate)) rates.set(l.rate, [0, 0]);
        const r = rates.get(l.rate);
        r[0] += l.net;
        r[1] += l.tax;
      }
      let taxSoFar = 0, centralSoFar = 0;
      for (const [rate, [net, tax]] of rates) {
        taxSoFar += tax;
        const central = d.inter ? 0 : Math.floor(taxSoFar / 2) - centralSoFar;
        centralSoFar += central;
        outward.push([
          d.date,
          d.no,
          d.kind,
          d.sourceNo || "",
          regular ? segment : "Other scheme",
          gst,
          d.place || "Review",
          scope,
          rate,
          sign * net,
          sign * central,
          d.inter ? 0 : sign * (tax - central),
          d.inter ? sign * tax : 0,
          sign * (net + tax)
        ]);
      }
    }
    if (gst && !/^\d{2}[A-Z0-9]{13}$/.test(gst)) flag("Review GSTIN format");
    if (!d.settings.gst && d.tax) flag("Seller GSTIN missing");
    if (d.lines.some((l) => !l.hsn)) flag("Missing HSN / SAC");
    if (d.inter && (d.cgst || d.sgst) || !d.inter && d.igst || d.tax !== d.cgst + d.sgst + d.igst || d.total !== d.net + d.tax || total(d.lines, (l) => l.tax) !== d.tax || total(d.lines, (l) => l.net) !== d.net)
      flag("Check tax split or document totals");
    if (d.settings.tax !== "Regular")
      flag("Separate non-regular scheme before filing");
    for (const l of d.lines) {
      const fields = [side, l.hsn || "Unclassified", l.unit || "", l.rate];
      const id = JSON.stringify(fields);
      if (!hsn.has(id)) hsn.set(id, [...fields, 0, 0, 0]);
      const r = hsn.get(id);
      r[4] = Math.round((r[4] + sign * l.qty) * 1e3) / 1e3;
      r[5] += sign * l.net;
      r[6] += sign * l.tax;
    }
  }
  return {
    docs,
    outward,
    supplies: [...supplies.values()],
    summary: [...summary.values()],
    hsn: [...hsn.values()],
    issues,
    checks,
    amounts
  };
}

// model.ts
var date = (d = /* @__PURE__ */ new Date()) => new Date(+d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
var uid = () => crypto.randomUUID();
var money = (v) => "\u20B9" + (v / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
var paise = (v) => Math.round(+v * 100);
var sum = (arr, fn) => arr.reduce((s, x) => s + fn(x), 0);
var types = [
  "Sale",
  "Quotation",
  "Proforma",
  "Delivery challan",
  "Purchase",
  "Purchase order",
  "Sales return",
  "Purchase return",
  "Receipt",
  "Supplier payment",
  "Expense",
  "Production",
  "Adjustment",
  "KOT",
  "Sales order"
];
var cash = ["Receipt", "Supplier payment", "Expense"];
function blank(kind = "Sale") {
  return {
    kind,
    lines: [],
    party: "",
    discount: 0,
    table: "",
    note: "",
    inter: false,
    method: "Cash",
    paid: "",
    second: 0,
    amount: 0,
    id: uid(),
    date: date()
  };
}
function calculate(x, s) {
  const subtotal = sum(
    x.lines,
    (l) => x.kind === "Production" ? l.materialCost : Math.round(l.price * l.qty)
  ), discount = paise(x.discount);
  if (discount < 0 || discount > subtotal || !Number.isSafeInteger(subtotal))
    throw Error("Check discount and prices");
  let running = 0, allocated = 0;
  const lines = x.lines.map((l) => {
    if (!(l.qty > 0) || l.price < 0 || !(l.rate >= 0 && l.rate <= 100))
      throw Error("Check quantity, price and tax");
    const gross = x.kind === "Production" ? l.materialCost : Math.round(l.price * l.qty);
    running += gross;
    const part = subtotal ? Math.round(discount * running / subtotal) - allocated : 0;
    allocated += part;
    const r = s.tax === "Regular" && !["Production", "Adjustment", "KOT"].includes(x.kind) ? +l.rate : 0;
    const base = gross - part, tax2 = Math.round(base * r / (s.inclusive ? 100 + r : 100)), net2 = base - (s.inclusive ? tax2 : 0);
    return { ...l, net: net2, tax: tax2, part, rate: r };
  });
  const tax = sum(lines, (l) => l.tax), net = sum(lines, (l) => l.net), total2 = cash.includes(x.kind) ? paise(x.amount) : net + tax;
  if (!Number.isSafeInteger(total2) || total2 < 0) throw Error("Invalid amount");
  return {
    subtotal,
    lines,
    tax,
    net,
    total: total2,
    cgst: x.inter ? 0 : Math.floor(tax / 2),
    sgst: x.inter ? 0 : Math.ceil(tax / 2),
    igst: x.inter ? tax : 0
  };
}
function balances(docs) {
  const due = /* @__PURE__ */ new Map();
  for (const d of docs)
    if (["Sale", "Purchase"].includes(d.kind)) due.set(d.id, d.total - d.paid);
  for (const d of docs)
    for (const part of d.allocations || [])
      if (due.has(part.id)) due.set(part.id, due.get(part.id) - part.amount);
  return due;
}
function payable(docs, due, x) {
  const kind = x.kind === "Receipt" ? "Sale" : "Purchase";
  return docs.filter(
    (d) => d.kind === kind && d.party === x.party && d.date <= x.date && (due.get(d.id) || 0) > 0
  ).reverse().sort((a, b) => a.date.localeCompare(b.date));
}
function allocate(docs, x, total2) {
  const result = [];
  if (!["Receipt", "Supplier payment"].includes(x.kind) || x.target === "advance")
    return result;
  const due = balances(docs);
  for (const d of payable(docs, due, x)) {
    if (x.target && x.target !== d.id) continue;
    const amount = Math.min(total2, due.get(d.id));
    result.push({ id: d.id, no: d.no, amount });
    total2 -= amount;
    if (!total2) break;
  }
  if (total2 && x.target)
    throw Error("Check the party, invoice date and open balance");
  return result;
}
var units = (value) => Math.round(value * 1e3) / 1e3;
function stockHistory(item, docs) {
  let balance = item.stock;
  const rows = [];
  for (const doc of docs) {
    for (const move of [...doc.movements || []].reverse()) {
      if (move.id !== item.id) continue;
      rows.push([doc.date, doc.no, doc.kind, move.q, balance]);
      balance = units(balance - move.q);
    }
  }
  rows.push(["", "", "Opening / prior edits", balance, balance]);
  return rows;
}
function production(x, items) {
  if (x.kind !== "Production") return x;
  if (+x.discount || x.waste < 0 || !Number.isFinite(+x.waste || 0))
    throw Error("Check production inputs");
  const byId = new Map(items.map((i) => [i.id, i]));
  const outputs = new Set(x.lines.map((l) => l.id));
  return {
    ...x,
    lines: x.lines.map((l) => {
      const product = byId.get(l.id);
      if (!product?.bom?.length || product.service || !(l.qty > 0))
        throw Error("Select a finished product with a recipe");
      const inputs = product.bom.map((part) => {
        const material = byId.get(part.id);
        if (!material || material.service || outputs.has(part.id) || !(part.qty > 0))
          throw Error("Use a separate component for " + product.name);
        const used = units(part.qty * l.qty * (1 + (+x.waste || 0) / 100));
        if (!used) throw Error("Material requirement is below 0.001 units");
        return {
          id: part.id,
          name: material.name,
          unit: material.unit,
          ...l.components?.[part.id] && {
            batch: l.components[part.id].batch,
            serials: l.components[part.id].serials
          },
          used,
          cost: Math.round(used * (material.cost ?? 0))
        };
      });
      const materialCost = sum(inputs, (p) => p.cost);
      return {
        ...l,
        bom: product.bom,
        inputs,
        materialCost,
        price: Math.round(materialCost / l.qty)
      };
    })
  };
}
function post(db, x) {
  if (x.kind !== "KOT") openDate(db, x.date);
  if (!warehouses(db).some((w) => w.id === (x.site ?? "")))
    throw Error("Unknown warehouse");
  x = production(x, db.items);
  const t = quote(db, x), k = x.kind, items = db.items.map((i) => ({ ...i })), person = db.parties.find((p) => p.id === x.party);
  if (x.salesOrderId || x.advanceId || x.invoiceId)
    throw Error("Use fulfilment controls");
  if (k === "Sales order" && !person) throw Error("Choose a customer");
  const deadline = k === "Sale" ? x.dueDate : k === "Sales order" ? x.promised : "";
  if (deadline) {
    openDate({}, deadline);
    if (deadline < x.date) throw Error("Due date precedes document date");
  }
  if (x.jobId) throw Error("Use production controls");
  if (x.receiptId || x.purchaseOrderId)
    throw Error("Use procurement for linked receipts");
  if (k === "Purchase order" && !person) throw Error("Choose a supplier");
  if (k === "Purchase" && x.vendorRef?.trim() && db.docs.some(
    (d) => d.kind === k && d.receiptId && d.party === x.party && d.vendorRef?.trim().toLowerCase() === x.vendorRef.trim().toLowerCase()
  ))
    throw Error("Supplier reference already billed");
  if (db.docs.some((d) => d.id === x.id)) throw Error("Already posted");
  if (cash.includes(k) ? !t.total : !t.lines.length)
    throw Error("Enter an amount or add items");
  if (x.waste < 0 || !Number.isFinite(+x.discount))
    throw Error("Invalid amounts");
  if (!x.date) throw Error("Date required");
  if (db.settings.irn && k === "Sale" && person?.gst)
    throw Error(
      "IRN required. Use a proforma and complete registration externally."
    );
  const gift = t.reward?.gift || 0;
  const paid = k === "Sales order" ? 0 : x.method === "Credit" ? gift : x.paid === "" ? t.total : paise(x.paid) + gift;
  if (!Number.isSafeInteger(paid) || paid < gift || !Number.isSafeInteger(paise(x.second)) || paise(x.second) < 0 || paise(x.second) > Math.min(paid, t.total) - gift)
    throw Error("Invalid payment");
  if (!person && (["Receipt", "Supplier payment"].includes(k) || paid < t.total))
    throw Error("Choose a party");
  if (k === "Sale" && person?.limit && paid < t.total) {
    const balance = sum(
      db.docs.filter((d) => d.party === x.party),
      (d) => d.kind === "Sale" ? d.total - d.paid : d.kind === "Sales return" ? d.paid - d.total : d.kind === "Receipt" ? -d.total : 0
    );
    if (balance + t.total - paid > paise(person.limit))
      throw Error("Credit limit exceeded");
  }
  if (cash.includes(k) && (x.method === "Credit" || paid !== t.total || x.lines.length))
    throw Error("Record the actual payment amount in full");
  if (+x.second && (x.method === (x.secondary || "UPI") || !["Cash", "Card", "Bank", "UPI"].includes(x.secondary || "UPI")))
    throw Error("Choose a different primary method for split payments");
  const allocations = allocate(db.docs, x, t.total);
  const movements = [];
  function move(id, q, line) {
    const i = items.find((v) => v.id === id);
    if (!i) throw Error("Unknown item");
    if (i.service) return;
    if (!Number.isFinite(q) || units(q) !== q || !q)
      throw Error("Use up to three decimal places for stock");
    track(i, x.site || "", q, line, x.date, k);
    locate(i, x.site, q);
    i.stock = units(+i.stock + q);
    if (!Number.isFinite(i.stock) || i.stock < 0)
      throw Error("Insufficient stock: " + i.name);
    movements.push({
      id,
      q,
      ...i.tracking ? { code: line.serials || line.batch } : {}
    });
  }
  for (const l of t.lines) {
    const factor = {
      Sale: -1,
      Purchase: 1,
      "Sales return": 1,
      "Purchase return": -1,
      Production: 1,
      Adjustment: x.reduce ? -1 : 1
    }[k];
    if (k === "Production") {
      for (const part of l.inputs) move(part.id, -part.used, part);
      const output = items.find((i) => i.id === l.id);
      output.cost = Math.round(
        (output.stock * (output.cost ?? 0) + l.materialCost) / (output.stock + l.qty)
      );
    }
    if (k === "Purchase") {
      const input = items.find((i) => i.id === l.id);
      if (input && !input.service)
        input.cost = Math.round(
          (input.stock * (input.cost ?? 0) + l.net) / (input.stock + l.qty)
        );
    }
    if (factor) move(l.id, factor * l.qty, l);
  }
  const y = +x.date.slice(0, 4) - (+x.date.slice(5, 7) < 4 ? 1 : 0), prefix = [
    "INV",
    "QT",
    "PF",
    "DC",
    "PUR",
    "PO",
    "CN",
    "DN",
    "RC",
    "PAY",
    "EX",
    "PR",
    "AD",
    "KT",
    "SO"
  ][types.indexOf(k)] + "-" + y + "-";
  const no = prefix + String(1 + db.docs.filter((d) => d.no.startsWith(prefix)).length).padStart(
    4,
    "0"
  );
  const doc = {
    ...x,
    ...t,
    ...k === "Purchase order" ? { approvalRequired: true } : {},
    reward: t.reward,
    no,
    person,
    settings: db.settings,
    movements,
    allocations,
    paid: Math.min(paid, t.total),
    change: Math.max(0, paid - t.total),
    time: Date.now()
  };
  return {
    ...db,
    items,
    docs: [doc, ...db.docs],
    held: db.held.filter((h) => h.id !== x.id)
  };
}
function fresh(name, demo = false) {
  let db = {
    settings: {
      name,
      tax: "Regular",
      state: "Manipur",
      paper: "A4",
      template: "Minimal",
      industry: "Retail",
      terms: "Thank you for your business."
    },
    rev: 0,
    docs: [],
    parties: [],
    items: [],
    held: []
  };
  if (!demo) return db;
  db.items = [
    "Studio Headphones",
    "Smart Watch",
    "Air Notebook",
    "Mobile Phone",
    "Magic Keyboard",
    "Wireless Mouse",
    "Digital Camera",
    "USB-C Adapter",
    "Desk Printer",
    "Smart TV",
    "Cappuccino",
    "Club Sandwich",
    "Classic Burger",
    "Margherita",
    "Green Tea",
    "Berry Cake",
    "Installation",
    "Spare Parts"
  ].map((name2, i) => ({
    name: name2,
    id: uid(),
    sku: "10" + String(i + 1).padStart(2, "0"),
    img: "img/" + [
      "Headphone",
      "Watch",
      "Laptop",
      "Mobile phone",
      "Keyboard",
      "Computer mouse",
      "Camera",
      "Electric plug",
      "Printer",
      "Television",
      "Hot beverage",
      "Sandwich",
      "Hamburger",
      "Pizza",
      "Teacup without handle",
      "Shortcake",
      "Toolbox",
      "Package"
    ][i] + ".png",
    price: [
      2499,
      3999,
      58e3,
      21900,
      1850,
      899,
      32e3,
      650,
      12500,
      31900,
      160,
      220,
      210,
      350,
      80,
      175,
      500,
      100
    ][i] * 100,
    cost: 5e3,
    stock: 500,
    unit: "pcs",
    rate: i >= 10 && i < 16 ? 5 : 18,
    category: i < 10 ? "Electronics" : i < 16 ? "Caf\xE9" : i === 16 ? "Services" : "Parts",
    service: i === 16
  }));
  db.items[0].bom = [{ id: db.items[17].id, qty: 2 }];
  db.parties = [
    "Aarav Sharma",
    "Nina Kapoor",
    "Rohan Singh",
    "Meera Das",
    "Kabir Shah",
    "Ananya Roy"
  ].map((name2) => ({ name: name2, id: uid() }));
  for (let n = 59; n >= 0; n--) {
    const d = /* @__PURE__ */ new Date();
    d.setDate(d.getDate() - Math.floor(n / 6));
    let i = [0, 1, 5, 4, 7, 0, 5, 0, 1, 10, 4, 7, 3, 5, 0, 1, 4][n % 17];
    db = post(db, {
      ...blank(n % 13 === 4 ? "Purchase" : "Sale"),
      date: date(d),
      party: db.parties[n % 6].id,
      method: ["UPI", "Cash", "Credit", "Card"][n % 4],
      lines: [{ ...db.items[i], qty: 1 + n % 3 }]
    });
  }
  return db;
}
var diningTable = (s) => /^Table [1-9]\d*$/.test(s);
function guardTable(db, x) {
  if (x.kind !== "Sale" || !diningTable(x.table)) return;
  if (db.held.some(
    (h) => h.kind === "Sale" && h.id !== x.id && h.table === x.table
  ))
    throw Error("Table occupied. Recall its order first.");
}
function kitchenChanges(x) {
  const before = new Map((x.sent || []).map((l) => [l.id, l]));
  const changes = [];
  for (const l of x.lines) {
    const old = before.get(l.id);
    if (old && (old.instruction || "") !== (l.instruction || "")) {
      changes.push({ ...old, cancel: true }, { ...l, cancel: false });
      before.delete(l.id);
      continue;
    }
    const q = units(l.qty - (old?.qty || 0));
    if (q) changes.push({ ...l, qty: Math.abs(q), cancel: q < 0 });
    before.delete(l.id);
  }
  for (const old of before.values()) changes.push({ ...old, cancel: true });
  return changes;
}
function checkOrder(db, x) {
  if (x.kind !== "Sale" || !x.id || db.docs.some((d) => d.id === x.id))
    throw Error("Select an open sale");
  const saved = db.held.find((h) => h.id === x.id);
  if (saved && diningTable(saved.table) && saved.table !== x.table)
    throw Error("Table changed. Recall the current order.");
  guardTable(db, x);
  calculate(x, db.settings);
  for (const l of x.lines)
    if (units(l.qty) !== l.qty || !db.items.some((i) => i.id === l.id))
      throw Error("Check product and quantity");
}
function splitOrder(db, x, counts) {
  if (x.coupon || x.giftCode || +x.points)
    throw Error("Apply codes and points after splitting the order");
  checkOrder(db, x);
  if (x.sent?.length && kitchenChanges(x).length)
    throw Error("Send outstanding kitchen changes before splitting");
  const selected = [], rest = [];
  for (const line of x.lines) {
    const qty = Number(counts[line.id] || 0);
    if (!Number.isFinite(qty) || qty < 0 || qty > line.qty || units(qty) !== qty)
      throw Error("Check the selected quantities");
    const serials = line.serials?.split(",").map((c) => c.trim());
    if (serials?.length && (!Number.isInteger(qty) || serials.length !== line.qty))
      throw Error("Check serials before splitting");
    if (qty)
      selected.push({
        ...line,
        qty,
        ...serials ? { serials: serials.slice(0, qty).join(", ") } : {}
      });
    if (qty < line.qty)
      rest.push({
        ...line,
        qty: units(line.qty - qty),
        ...serials ? { serials: serials.slice(qty).join(", ") } : {}
      });
  }
  if (!selected.length || !rest.length)
    throw Error("Choose part of the order and leave at least one item");
  const gross = (lines) => sum(lines, (l) => Math.round(l.qty * l.price));
  const total2 = gross(selected) + gross(rest);
  const discount = paise(x.discount);
  const share = total2 ? Math.round(discount * gross(selected) / total2) : 0;
  const bill = {
    ...x,
    lines: selected,
    discount: share / 100,
    sent: [],
    parentOrder: x.id
  };
  const remaining = {
    ...x,
    lines: rest,
    discount: (discount - share) / 100,
    paid: "",
    method: "Cash",
    second: 0,
    sent: x.sent?.length ? rest : []
  };
  const original = calculate(x, db.settings).total;
  if (calculate(bill, db.settings).total + calculate(remaining, db.settings).total !== original)
    throw Error(
      "Rounding changes this total. Select different quantities or settle together."
    );
  return { bill, remaining };
}
function orderAction(db, op) {
  const { order: x, type, now, id } = op;
  checkOrder(db, x);
  const kept = db.held.filter((h) => h.id !== x.id);
  const base = { ...x, opened: x.opened || now };
  function store(h) {
    return { ...db, held: [h, ...kept] };
  }
  if (["move", "stage"].includes(type) && !db.held.some((h) => h.id === x.id))
    throw Error("Recall an open table");
  if (type === "move") {
    if (!diningTable(op.to) || +op.to.slice(6) > (db.settings.tables || 10) || op.to === x.table)
      throw Error("Choose a different available table");
    const moved = { ...base, table: op.to };
    guardTable(db, moved);
    return store(moved);
  }
  if (type === "stage") {
    if (!["Preparing", "Ready", "Served"].includes(op.stage))
      throw Error("Invalid order status");
    return store({ ...base, stage: op.stage });
  }
  if (type === "split") {
    const { bill, remaining } = splitOrder(db, base, op.counts);
    if (!["Cash", "UPI", "Card", "Bank"].includes(op.method))
      throw Error("Choose payment method");
    const result2 = post(db, {
      ...bill,
      id,
      method: op.method,
      paid: "",
      second: 0
    });
    result2.docs[0].time = now;
    return { ...result2, held: [remaining, ...kept] };
  }
  if (type !== "ticket" && type !== "void") throw Error("Unknown operation");
  const voided = type === "void";
  if (voided && !op.reason?.trim()) throw Error("Enter a cancellation reason");
  const lines = kitchenChanges(voided ? { ...x, lines: [] } : x);
  if (!lines.length) {
    if (voided) return { ...db, held: kept };
    throw Error(
      "No kitchen changes. Reprint from Restaurant history if needed."
    );
  }
  const result = post(db, {
    ...blank("KOT"),
    id,
    date: x.date,
    table: x.table,
    lines,
    note: voided ? op.reason : x.note,
    orderId: x.id,
    guests: x.guests
  });
  result.docs[0].time = now;
  const next = {
    ...base,
    sent: x.lines,
    stage: "Preparing",
    lastTicket: result.docs[0].no
  };
  return {
    ...result,
    held: voided || !x.lines.length ? kept : [next, ...kept]
  };
}
function tenderTotals(docs) {
  const totals = { Cash: 0, UPI: 0, Card: 0, Bank: 0 };
  for (const d of docs) {
    const sign = ["Gift issue", "Sale", "Receipt", "Purchase return"].includes(
      d.kind
    ) ? 1 : ["Sales return", "Purchase", "Expense", "Supplier payment"].includes(
      d.kind
    ) ? -1 : 0;
    if (!sign || !d.paid) continue;
    const extra = paise(d.second || 0);
    if (Object.hasOwn(totals, d.method))
      totals[d.method] += sign * (d.paid - extra - (d.reward?.gift || 0));
    if (extra && Object.hasOwn(totals, d.secondary || "UPI"))
      totals[d.secondary || "UPI"] += sign * extra;
  }
  return totals;
}
var printPapers = [
  "A4",
  "A5",
  "A4 landscape",
  "A5 landscape",
  "80 mm",
  "58 mm"
];
var printThemes = [
  "Minimal",
  "Classic GST",
  "Modern",
  "Compact",
  "Premium",
  "Retail POS",
  "Restaurant"
];
function printOptions(settings, kind, paper) {
  const profile = settings.printProfiles?.[kind] || {};
  const requested = paper || profile.defaultPaper || (kind === "KOT" ? "80 mm" : settings.paper);
  const size = printPapers.includes(requested) ? requested : "A4";
  const roll = size.endsWith("mm"), small = size.startsWith("A5");
  const config = profile.sizes?.[size] || {};
  const theme = config.template || settings.template;
  return {
    font: "Inter",
    fontSize: roll ? 10 : small ? 11 : 13,
    margin: roll ? 3 : small ? 7 : 10,
    color: "#1764c0",
    serial: !roll,
    hsn: true,
    taxRate: true,
    sku: false,
    unit: true,
    itemDiscount: false,
    taxable: false,
    taxAmount: false,
    batch: false,
    expiry: false,
    words: !roll,
    logo: true,
    signature: !roll,
    bank: true,
    qr: true,
    terms: true,
    copy: "Unlabelled",
    copies: 1,
    ...config,
    paper: size,
    template: kind === "KOT" ? "Kitchen ticket" : printThemes.includes(theme) ? theme : "Minimal"
  };
}
function updateProfile(settings, kind, config) {
  const profiles = settings.printProfiles || {}, profile = profiles[kind] || {};
  return {
    ...settings,
    printProfiles: {
      ...profiles,
      [kind]: {
        defaultPaper: config.paper,
        sizes: { ...profile.sizes, [config.paper]: config }
      }
    }
  };
}
function rupeeWords(amount) {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw Error("Invalid amount");
  const small = "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen".split(
    " "
  );
  const tens = "  Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety".split(
    " "
  );
  function say(n) {
    if (n < 20) return small[n];
    if (n < 100)
      return tens[Math.floor(n / 10)] + (n % 10 ? " " + small[n % 10] : "");
    const unit = n >= 1e7 ? 1e7 : n >= 1e5 ? 1e5 : n >= 1e3 ? 1e3 : 100;
    return say(Math.floor(n / unit)) + " " + { 100: "Hundred", 1e3: "Thousand", 1e5: "Lakh", 1e7: "Crore" }[unit] + (n % unit ? " " + say(n % unit) : "");
  }
  const r = Math.floor(amount / 100), p = amount % 100;
  return say(r) + (r === 1 ? " Rupee" : " Rupees") + (p ? " and " + say(p) + (p === 1 ? " Paisa" : " Paise") : "") + " Only";
}
function warehouses(db) {
  return [{ id: "", name: "Main" }, ...db.distribution?.sites || []];
}
function available(i, site = "") {
  return site ? i.locations?.[site] ?? 0 : units(i.stock - sum(Object.values(i.locations || {}), Number));
}
function locate(i, site, q) {
  const next = units(available(i, site) + q);
  if (!Number.isFinite(next) || next < 0)
    throw Error("Insufficient stock: " + i.name + " in selected warehouse");
  if (site) i.locations = { ...i.locations, [site]: next };
}
function distribute(db, a) {
  const { sites = [], rules = [], transfers = [] } = db.distribution || {};
  let distribution = { ...db.distribution, sites, rules, transfers }, items = db.items;
  const item = items.find((i) => i.id === a.item);
  if (["track", "count"].includes(a.type)) return inventoryAction(db, a, item);
  if (a.type === "site") {
    const name = String(a.name || "").trim();
    if (!name || name.length > 60 || warehouses(db).some((s) => s.name.toLowerCase() === name.toLowerCase()))
      throw Error("Enter a unique warehouse name");
    distribution.sites = [...sites, { id: "W" + (sites.length + 1), name }];
  } else if (a.type === "transfer") {
    openDate(db, a.date);
    if (!item || item.service || a.from === a.to || ![a.from, a.to].every((w) => warehouses(db).some((s) => s.id === w)))
      throw Error("Choose an item and two different warehouses");
    if (!(a.qty > 0) || !Number.isSafeInteger(Math.round(a.qty * 1e3)) || units(a.qty) !== a.qty)
      throw Error("Use a positive quantity with up to three decimals");
    const copy = { ...item };
    if (available(item, a.from) < a.qty)
      throw Error("Insufficient stock: " + item.name);
    const tag = { ...a };
    track(copy, a.from, -a.qty, tag, a.date, "Transfer");
    track(copy, a.to, a.qty, tag, a.date, "Transfer");
    if (a.from) locate(copy, a.from, -a.qty);
    if (a.to) locate(copy, a.to, a.qty);
    items = items.map((i) => i === item ? copy : i);
    distribution.transfers = [
      {
        ...a,
        no: "TR-" + (transfers.length + 1),
        name: item.name,
        unit: item.unit
      },
      ...transfers
    ];
  } else if (a.type === "rate" || a.type === "remove") {
    const rest = rules.filter(
      (r) => r.item !== a.item || r.party !== a.party || r.min !== a.min
    );
    if (a.type === "rate") {
      if (!item || a.party !== "" && !db.parties.some((p) => p.id === a.party) || !(a.min > 0) || !Number.isFinite(a.min) || units(a.min) !== a.min || !Number.isSafeInteger(a.price) || a.price <= 0)
        throw Error("Choose an item and enter a positive quantity and price");
      rest.unshift({
        item: a.item,
        party: a.party,
        min: a.min,
        price: a.price
      });
    }
    distribution.rules = rest;
  } else throw Error("Invalid warehouse action");
  return { ...db, items, distribution };
}
function tier(db, x, item, qty) {
  if (![
    "Sale",
    "Quotation",
    "Proforma",
    "Delivery challan",
    "Sales order",
    "KOT"
  ].includes(x.kind))
    return;
  return db.distribution?.rules?.filter(
    (r) => r.item === item.id && (!r.party || r.party === x.party) && qty >= r.min
  ).sort((a, b) => Number(!!b.party) - Number(!!a.party) || b.min - a.min)[0];
}
function reprice(db, x) {
  if (![
    "Sale",
    "Quotation",
    "Proforma",
    "Delivery challan",
    "Sales order",
    "KOT"
  ].includes(x.kind))
    return x;
  return {
    ...x,
    lines: x.lines.map((l) => {
      if (l.manualPrice) return l;
      const r = tier(db, x, l, l.qty);
      if (!r && !l.priceTier) return l;
      return {
        ...l,
        basePrice: l.basePrice ?? l.price,
        price: r?.price ?? l.basePrice ?? l.price,
        priceTier: r ? (r.party ? "Customer" : "Wholesale") + " \xB7 " + r.min + "+" : ""
      };
    })
  };
}
function lotQty(i, site, code) {
  return i.lots?.find((l) => l.site === site && l.code === code)?.qty ?? 0;
}
function unassigned(i, site) {
  return units(
    available(i, site) - sum(
      (i.lots || []).filter((l) => l.site === site),
      (l) => l.qty
    )
  );
}
function track(i, site, q, line, day, kind) {
  if (!i.tracking) {
    if (i.expiry && i.expiry < day && ["Sale", "Production"].includes(kind) && q < 0)
      throw Error("Expired: " + i.name);
    return;
  }
  const serial = i.tracking === "Serial";
  const codes = String((serial ? line.serials : line.batch) || "").split(",").map((c) => c.trim());
  if (codes.some((c) => !c || c.length > 80) || new Set(codes).size !== codes.length || codes.length !== (serial ? Math.abs(q) : 1))
    throw Error(
      i.name + ": enter " + (serial ? "one unique serial per unit" : "one batch per line")
    );
  const lots = (i.lots || []).map((l) => ({ ...l }));
  for (const code of codes) {
    const known = lots.find((l) => l.code === code);
    const lot = lots.find((l) => l.site === site && l.code === code);
    if (serial && q > 0 && lots.some((l) => l.code === code && l.qty > 0))
      throw Error("Serial already in stock: " + code);
    if (serial && known && kind === "Purchase")
      throw Error("Serial already recorded. Use a return.");
    const expiry = known?.expiry ?? (line.expiry || "");
    if (expiry) openDate({}, expiry);
    if (known && q > 0 && line.expiry && line.expiry !== expiry)
      throw Error("Expiry differs for " + code);
    if (expiry && expiry < day && q < 0 && ["Sale", "Production"].includes(kind))
      throw Error("Expired: " + code);
    const qty = units((lot?.qty || 0) + (serial ? Math.sign(q) : q));
    if (qty < 0)
      throw Error("Insufficient stock for " + code + " in selected warehouse");
    if (lot) lot.qty = qty;
    else lots.push({ site, code, qty, expiry });
    if (!serial) line.expiry = expiry;
  }
  if (serial) {
    line.serials = codes.join(", ");
    line.batch = "";
    line.expiry = codes.length === 1 ? lots.find((l) => l.code === codes[0]).expiry : "";
  } else line.batch = codes[0];
  i.lots = lots;
}
function inventoryAction(db, a, item) {
  if (!item || item.service || !warehouses(db).some((w) => w.id === a.site))
    throw Error("Select a product and warehouse");
  openDate(db, a.date);
  const copy = { ...item }, line = { batch: a.batch, serials: a.serials, expiry: a.expiry };
  if (a.type === "track") {
    if (!["Batch", "Serial"].includes(a.mode) || item.tracking && item.tracking !== a.mode)
      throw Error("Check tracking mode");
    if (!(a.qty >= 0) || !Number.isFinite(a.qty) || units(a.qty) !== a.qty || a.qty > unassigned(item, a.site) || !a.qty && item.tracking)
      throw Error("Check unassigned quantity");
    if (a.mode === "Serial" && warehouses(db).some((w) => !Number.isSafeInteger(available(item, w.id))))
      throw Error("Serial tracking requires whole units in every warehouse");
    copy.tracking = a.mode;
    if (a.qty) track(copy, a.site, a.qty, line, a.date, "Opening");
    return { ...db, items: db.items.map((i) => i === item ? copy : i) };
  }
  const code = item.tracking === "Serial" ? a.serials?.trim() : a.batch?.trim();
  if (item.tracking && (!code || code.includes(",")))
    throw Error("Count one batch or serial at a time");
  const before = item.tracking ? lotQty(item, a.site, code) : available(item, a.site);
  if (!Number.isFinite(a.qty) || a.qty < 0 || units(a.qty) !== a.qty || item.tracking === "Serial" && ![0, 1].includes(a.qty) || !a.note?.trim())
    throw Error("Check count and enter a reason");
  if (item.tracking && unassigned(item, a.site) > 0)
    throw Error("Assign remaining stock before counting");
  if (!a.id || !Number.isSafeInteger(a.time) || db.distribution?.counts?.some((c) => c.id === a.id))
    throw Error("Invalid count reference");
  const delta = units(a.qty - before);
  let result = db;
  if (delta) {
    const entry = {
      ...blank("Adjustment"),
      id: a.id,
      date: a.date,
      site: a.site,
      reduce: delta < 0,
      note: "Stock count \xB7 " + a.note,
      lines: [
        {
          id: item.id,
          name: item.name,
          sku: item.sku,
          unit: item.unit,
          price: item.cost || 0,
          cost: item.cost || 0,
          rate: 0,
          qty: Math.abs(delta),
          ...line
        }
      ]
    };
    result = post(db, entry);
    result.docs[0].time = a.time;
  }
  return {
    ...result,
    distribution: {
      ...db.distribution,
      counts: [
        { ...a, before, delta, no: delta ? result.docs[0].no : "Verified" },
        ...db.distribution?.counts || []
      ]
    }
  };
}
function activeShift(db) {
  const s = db?.shifts?.[0];
  return s && !s.closed ? s : null;
}
function guardShift(db, user, kind) {
  const shift = activeShift(db);
  if (shift && shift.user !== user && [
    "Gift issue",
    "Sale",
    "Purchase",
    "Sales return",
    "Purchase return",
    ...cash
  ].includes(kind))
    throw Error(
      "Drawer assigned to " + shift.user + ". Close that shift first."
    );
}
function reconcile(db, shift) {
  const end = shift.end ?? db.docs.length;
  if (end > db.docs.length || end < shift.start || shift.start < 0)
    throw Error("Invalid shift history");
  const docs = db.docs.slice(db.docs.length - end, db.docs.length - shift.start).filter(
    (d) => [
      "Gift issue",
      "Sale",
      "Purchase",
      "Sales return",
      "Purchase return",
      ...cash
    ].includes(d.kind)
  );
  const tenders = tenderTotals(docs);
  const sales = sum(
    docs,
    (d) => d.kind === "Sale" ? d.total : d.kind === "Sales return" ? -d.total : 0
  );
  const movement = sum(shift.moves, (m) => m.amount);
  const expected = shift.opening + tenders.Cash + movement;
  if (!Number.isSafeInteger(expected)) throw Error("Invalid drawer balance");
  return {
    docs,
    tenders,
    sales,
    movement,
    expected,
    variance: shift.counted == null ? null : shift.counted - expected
  };
}
function shiftAction(db, op, user, role, now = Date.now()) {
  const current = activeShift(db), shifts = db.shifts || [];
  const amount = op.amount, note = String(op.note || "").trim();
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > 1e12 || note.length > 250)
    throw Error("Check amount and note");
  if (!current) {
    if (op.type !== "open") throw Error("Open a shift first");
    return {
      ...db,
      rev: db.rev + 1,
      shifts: [
        {
          no: shifts.length + 1,
          user,
          opened: now,
          start: db.docs.length,
          opening: amount,
          moves: []
        },
        ...shifts
      ]
    };
  }
  if (current.user !== user && !(op.type === "close" && role === "Owner"))
    throw Error("Drawer assigned to " + current.user);
  const { expected } = reconcile(db, current);
  let next;
  if (op.type === "close") {
    if ((expected !== amount || current.user !== user) && !note)
      throw Error("Explain the difference or owner override");
    next = {
      ...current,
      closed: now,
      closedBy: user,
      end: db.docs.length,
      counted: amount,
      note
    };
  } else if (["in", "out"].includes(op.type)) {
    if (!amount || !note) throw Error("Enter an amount and a reason");
    if (op.type === "out" && amount > expected)
      throw Error("Insufficient drawer cash");
    next = {
      ...current,
      moves: [
        { time: now, note, amount: op.type === "out" ? -amount : amount },
        ...current.moves
      ]
    };
  } else throw Error("Shift already open");
  return { ...db, rev: db.rev + 1, shifts: [next, ...shifts.slice(1)] };
}
function rewardBalance(db, party) {
  return sum(
    db.docs.filter((d) => d.party === party && d.reward),
    (d) => d.reward.earned - d.reward.used
  );
}
var codeOf = (v) => String(v || "").trim().toUpperCase();
function giftBalance(db, code) {
  const key = codeOf(code);
  return sum(
    db.docs,
    (d) => d.kind === "Gift issue" && d.giftId === key ? d.total : d.reward?.giftCode === key ? -d.reward.gift : 0
  );
}
function couponUses(db, code) {
  return db.docs.filter((d) => d.reward?.coupon === code).length;
}
function rewardAction(db, a, user, now = Date.now()) {
  const { members = [], coupons = [] } = db.rewards || {};
  const next = { ...db, rev: db.rev + 1 };
  const code = codeOf(a.code);
  const valid = (n) => Number.isSafeInteger(n) && n > 0 && n <= 1e10;
  if (a.type === "member") {
    if (!db.parties.some((p) => p.id === a.party) || !Number.isInteger(a.rate) || a.rate < 0 || a.rate > 1e4 || !valid(a.step) || a.step < 100)
      throw Error("Select a customer and check discount and earning rate");
    next.rewards = {
      members: [
        { party: a.party, rate: a.rate, step: a.step, active: !!a.active },
        ...members.filter((m) => m.party !== a.party)
      ],
      coupons
    };
  } else {
    if (!/^[A-Z0-9_-]{3,32}$/.test(code))
      throw Error("Use 3\u201332 letters, digits, dashes or underscores");
    const existing = coupons.find((c) => c.code === code);
    if (a.type === "disable" && existing) {
      next.rewards = {
        members,
        coupons: coupons.map(
          (c) => c === existing ? { ...c, disabled: true } : c
        )
      };
      return next;
    }
    if (existing || db.docs.some((d) => d.giftId === code))
      throw Error("Code already issued");
    if (a.expiry) {
      openDate({}, a.expiry);
      if (a.expiry < date()) throw Error("Expiry is in the past");
    }
    if (!valid(a.amount)) throw Error("Enter a positive amount");
    if (a.type === "coupon") {
      if (!valid(a.limit) || !Number.isSafeInteger(a.min) || a.min < 0 || a.percent && a.amount > 1e4)
        throw Error("Check usage limit, minimum and value");
      next.rewards = {
        members,
        coupons: [
          {
            code,
            amount: a.amount,
            percent: !!a.percent,
            expiry: a.expiry,
            min: a.min,
            limit: a.limit
          },
          ...coupons
        ]
      };
    } else if (a.type === "gift") {
      guardShift(db, user, "Gift issue");
      openDate(db, date());
      if (!["Cash", "Card", "UPI", "Bank"].includes(a.method))
        throw Error("Payment method required");
      const d = {
        ...blank("Gift issue"),
        no: "GV-" + (db.docs.filter((d2) => d2.kind === "Gift issue").length + 1),
        time: now,
        settings: db.settings,
        giftId: code,
        expiry: a.expiry,
        method: a.method,
        paid: a.amount,
        total: a.amount,
        net: 0,
        subtotal: 0,
        tax: 0,
        cgst: 0,
        sgst: 0,
        igst: 0,
        change: 0,
        movements: [],
        allocations: [],
        issuedBy: user
      };
      next.docs = [d, ...db.docs];
    } else throw Error("Unknown rewards action");
  }
  return next;
}
function quote(db, x) {
  const sale = x.kind === "Sale", returned = x.kind === "Sales return";
  if (returned) {
    const t2 = calculate(x, db.settings);
    if (!x.rewardSource) return t2;
    const original = db.docs.find(
      (d) => d.kind === "Sale" && d.id === x.rewardSource && d.party === x.party && d.reward
    );
    if (!original || x.date < original.date)
      throw Error("Check original rewards invoice and return date");
    const past = db.docs.filter(
      (d) => d.kind === "Sales return" && d.reward?.source === original.id
    );
    const history = past.flatMap((d) => d.lines);
    const qty = (lines, id) => units(
      sum(
        lines.filter((l) => l.id === id),
        (l) => l.qty
      )
    );
    const value = (lines) => sum(
      original.lines,
      (l) => Math.round(l.price * l.qty) * qty(lines, l.id) / qty(original.lines, l.id)
    );
    const all = [...history, ...t2.lines];
    for (const l of t2.lines)
      if (qty(all, l.id) > qty(original.lines, l.id))
        throw Error("Return quantity exceeds original sale");
    if (sum(past, (d) => d.total) + t2.total > original.total)
      throw Error("Return exceeds invoice value. Check original discounts.");
    const undo = (n) => original.subtotal ? Math.round(n * value(history) / original.subtotal) - Math.round(n * value(all) / original.subtotal) : 0;
    return {
      ...t2,
      reward: {
        source: original.id,
        earned: undo(original.reward.earned),
        used: undo(original.reward.used),
        membership: 0,
        coupon: "",
        saving: 0,
        gift: 0,
        giftCode: ""
      }
    };
  }
  const member = db.rewards?.members?.find(
    (m) => m.party === x.party && m.active
  );
  const coupon = codeOf(x.coupon), giftCode = codeOf(x.giftCode), used = Number(x.points || 0);
  if (!sale || !member && !coupon && !giftCode && !used)
    return calculate(x, db.settings);
  const manual = paise(x.manualDiscount ?? x.discount);
  const base = calculate({ ...x, discount: manual / 100 }, db.settings);
  const remaining = base.subtotal - manual;
  const membership = sale && member ? Math.round(remaining * member.rate / 1e4) : 0;
  let saving = 0, gift = 0;
  if (coupon) {
    const c = db.rewards?.coupons?.find((c2) => c2.code === coupon);
    if (!sale || !c || c.disabled || c.expiry && (c.expiry < x.date || c.expiry < date()) || couponUses(db, coupon) >= c.limit)
      throw Error("Coupon unavailable or expired");
    if (remaining - membership < c.min)
      throw Error("Coupon minimum " + money(c.min));
    saving = Math.min(
      remaining - membership,
      c.percent ? Math.round((remaining - membership) * c.amount / 1e4) : c.amount
    );
    if (!saving) throw Error("No coupon discount available");
  }
  if (used && (!sale || !member || !Number.isSafeInteger(used) || used < 0 || used > rewardBalance(db, x.party)))
    throw Error("Check available points");
  const discount = (manual + membership + saving + used * 100) / 100;
  const t = calculate({ ...x, discount }, db.settings);
  if (giftCode) {
    const v = db.docs.find(
      (d) => d.kind === "Gift issue" && d.giftId === giftCode
    );
    if (!sale || !v || x.date < v.date || v.expiry && (v.expiry < x.date || v.expiry < date()))
      throw Error("Invalid or expired voucher");
    gift = Math.min(t.total, giftBalance(db, giftCode));
    if (!(gift > 0)) throw Error("No voucher balance available");
  }
  const earned = member ? Math.floor(t.net / member.step) : 0;
  return {
    ...t,
    discount,
    manualDiscount: manual / 100,
    reward: {
      membership,
      coupon,
      saving,
      earned,
      used,
      giftCode,
      gift,
      remaining: gift ? giftBalance(db, giftCode) - gift : 0
    }
  };
}
function orderStatus(db, order) {
  const events = (db.buying?.events || []).filter((e) => e.order === order.id);
  const receipts = db.docs.filter(
    (d) => d.kind === "Goods receipt" && d.purchaseOrderId === order.id
  );
  const remaining = order.lines.map(
    (l, j) => units(
      l.qty - sum(
        receipts.flatMap((d) => d.lines).filter((r) => r.orderLine === j),
        (r) => r.qty
      )
    )
  );
  const legacy = !order.approvalRequired && !events.length && db.docs.find(
    (d) => d.kind === "Purchase" && d.party === order.party && d.note?.trim() === "From " + order.no
  );
  if (legacy)
    return {
      events,
      receipts,
      remaining: remaining.map(() => 0),
      status: "Previously converted",
      legacy
    };
  const status = remaining.every((q) => !q) ? "Received" : events[0]?.type === "close" ? "Closed" : events[0]?.type === "reject" ? "Rejected" : receipts.length ? "Partial" : events.length ? "Approved" : "Pending";
  return { events, receipts, remaining, status };
}
function supplierPrices(db, item) {
  const prices = /* @__PURE__ */ new Map();
  for (const d of db.docs) {
    if (d.kind !== "Purchase" || !d.party) continue;
    const rows = d.lines.filter((l) => l.id === item);
    if (!rows.length || prices.get(d.party)?.date >= d.date) continue;
    prices.set(d.party, {
      party: d.party,
      date: d.date,
      source: d.no,
      price: Math.round(sum(rows, (l) => l.net) / sum(rows, (l) => l.qty))
    });
  }
  for (const o of db.buying?.offers || []) {
    if (o.item === item && (!o.expiry || o.expiry >= date()))
      prices.set(o.party, { ...o, source: "Quote" });
  }
  return [...prices.values()].sort((a, b) => a.price - b.price);
}
function reorderPlan(db, site) {
  const pending = /* @__PURE__ */ new Map();
  for (const d of db.docs.filter(
    (d2) => d2.kind === "Purchase order" && (d2.site || "") === site
  )) {
    const { status, remaining } = orderStatus(db, d);
    if (!["Pending", "Approved", "Partial"].includes(status)) continue;
    d.lines.forEach(
      (l, j) => pending.set(l.id, units((pending.get(l.id) || 0) + remaining[j]))
    );
  }
  return db.items.filter((i) => !i.service).map((i) => {
    const stock = available(i, site), level = i.reorder ?? 5, incoming = pending.get(i.id) || 0;
    const qty = units(Math.max(1, level * 2) - stock - incoming);
    return {
      i,
      stock,
      level,
      incoming,
      qty,
      offer: stock + incoming <= level ? supplierPrices(db, i.id)[0] : null
    };
  }).filter((r) => r.stock + r.incoming <= r.level && r.qty > 0);
}
function buyingAction(db, a, user, role) {
  if (!["Owner", "Manager"].includes(role))
    throw Error("Manager or owner required");
  const { events = [], offers = [] } = db.buying || {};
  const next = { ...db, rev: db.rev + 1 };
  if (a.type === "quote") {
    if (!db.items.some((i) => i.id === a.item) || !db.parties.some((p) => p.id === a.party) || !Number.isSafeInteger(a.price) || a.price <= 0)
      throw Error("Select a supplier and enter a positive price");
    if (a.expiry) {
      openDate({}, a.expiry);
      if (a.expiry < date()) throw Error("Quote already expired");
    }
    next.buying = {
      events,
      offers: [
        {
          item: a.item,
          party: a.party,
          price: a.price,
          expiry: a.expiry,
          date: date()
        },
        ...offers.filter((o) => o.party !== a.party || o.item !== a.item)
      ]
    };
    return next;
  }
  const source = db.docs.find((d) => d.id === a.id);
  if (a.type === "bill") {
    guardShift(db, user, "Purchase");
    openDate(db, a.date);
    const ref = String(a.ref || "").trim();
    if (!ref || source?.kind !== "Goods receipt" || a.date < source.date)
      throw Error("Check receipt, bill date and supplier reference");
    if (db.docs.some(
      (d) => d.receiptId === source.id || d.kind === "Purchase" && d.party === source.party && d.vendorRef?.trim().toLowerCase() === ref.toLowerCase()
    ))
      throw Error("Receipt or supplier reference already billed");
    const y = +a.date.slice(0, 4) - (+a.date.slice(5, 7) < 4 ? 1 : 0);
    const prefix = "PUR-" + y + "-";
    const no2 = prefix + String(
      db.docs.filter((d) => d.no.startsWith(prefix)).length + 1
    ).padStart(4, "0");
    const bill = {
      ...source,
      kind: "Purchase",
      no: no2,
      id: uid(),
      receiptId: source.id,
      sourceNo: source.no,
      date: a.date,
      time: Date.now(),
      method: "Credit",
      paid: 0,
      vendorRef: ref,
      movements: [],
      note: "Matched to " + source.no + " \xB7 " + source.sourceNo
    };
    next.docs = [bill, ...db.docs];
    return next;
  }
  if (source?.kind !== "Purchase order") throw Error("Select a purchase order");
  const { remaining, status } = orderStatus(db, source);
  if (a.type !== "receive") {
    if (role !== "Owner") throw Error("Owner approval required");
    if (!(status === "Pending" && ["approve", "reject"].includes(a.type) || ["Partial", "Approved"].includes(status) && a.type === "close"))
      throw Error("Order status changed");
    const note = String(a.note || "").trim();
    if (a.type !== "approve" && !note) throw Error("Enter a reason");
    if (a.type === "approve" && !source.person)
      throw Error("Recreate this order with a supplier");
    next.buying = {
      offers,
      events: [
        { order: a.id, type: a.type, note, user, time: Date.now() },
        ...events
      ]
    };
    return next;
  }
  if (!["Approved", "Partial"].includes(status) || !source.person || a.date < source.date)
    throw Error("Check approval and receipt date");
  if (source.settings.inclusive !== db.settings.inclusive || source.settings.tax !== db.settings.tax)
    throw Error("Tax settings changed. Review the order first.");
  let discount = 0;
  const lines = source.lines.flatMap((l, j) => {
    const input = a.rows?.[j], qty = input?.qty ?? 0;
    if (!Number.isFinite(qty) || qty < 0 || qty > remaining[j] || units(qty) !== qty)
      throw Error("Check receipt quantity for " + l.name);
    if (!qty) return [];
    const i = db.items.find((i2) => i2.id === l.id);
    if (!i || !!i.service !== !!l.service)
      throw Error("Check product type for " + l.name);
    const part = l.part || 0;
    discount += Math.round(part * remaining[j] / l.qty) - Math.round(part * (remaining[j] - qty) / l.qty);
    return [
      {
        ...l,
        qty,
        orderLine: j,
        batch: input.batch || "",
        expiry: input.expiry || "",
        serials: input.serials || ""
      }
    ];
  });
  const receipt = post(db, {
    ...blank("Purchase"),
    lines,
    date: a.date,
    party: source.party,
    site: source.site,
    place: source.place,
    inter: source.inter,
    method: "Credit",
    discount: discount / 100,
    note: String(a.note || "").trim()
  });
  const no = "GRN-" + String(
    1 + db.docs.filter((d) => d.kind === "Goods receipt").length
  ).padStart(5, "0");
  receipt.docs[0] = {
    ...receipt.docs[0],
    kind: "Goods receipt",
    no,
    sourceNo: source.no,
    purchaseOrderId: source.id,
    receivedBy: user
  };
  receipt.rev = next.rev;
  return receipt;
}
function materialPlan(db, site) {
  const totals = /* @__PURE__ */ new Map();
  for (const job of db.jobs || []) {
    if (job.status !== "Planned" || job.site !== site) continue;
    for (const part of job.parts) {
      const row = totals.get(part.id) || {
        id: part.id,
        name: part.name,
        unit: part.unit,
        required: 0,
        stock: 0,
        short: 0
      };
      row.required = units(row.required + part.used);
      totals.set(part.id, row);
    }
  }
  return [...totals.values()].map((row) => {
    const i = db.items.find((i2) => i2.id === row.id);
    const stock = i ? available(i, site) : 0;
    return { ...row, stock, short: Math.max(0, units(row.required - stock)) };
  });
}
function jobAction(db, a, user, role) {
  if (!["Manager", "Owner"].includes(role) || db.settings.manufacturing === false)
    throw Error("Manufacturing unavailable");
  const jobs = db.jobs || [], next = { ...db, rev: db.rev + 1 };
  const validQty = (q) => Number.isFinite(q) && q > 0 && units(q) === q && Number.isSafeInteger(Math.round(q * 1e3));
  const check = (n) => {
    if (!Number.isSafeInteger(n) || n < 0)
      throw Error("Check production costs");
    return n;
  };
  const note = String(a.note || "").trim();
  openDate(db, a.date);
  if (a.type === "plan") {
    const product = db.items.find((i) => i.id === a.item);
    if (!product || !validQty(a.qty) || !warehouses(db).some((w) => w.id === a.site) || !Number.isFinite(a.waste) || a.waste < 0)
      throw Error("Check product, quantity, allowance and warehouse");
    if (a.due) {
      openDate({}, a.due);
      if (a.due < a.date) throw Error("Due date precedes order");
    }
    const line = production(
      {
        ...blank("Production"),
        waste: a.waste,
        lines: [{ id: a.item, qty: a.qty }]
      },
      db.items
    ).lines[0];
    if (line.inputs.some((p) => !validQty(p.used)) || new Set(line.inputs.map((p) => p.id)).size !== line.inputs.length)
      throw Error("Check recipe quantities");
    const job2 = {
      id: uid(),
      no: "WO-" + String(jobs.length + 1).padStart(5, "0"),
      createdBy: user,
      date: a.date,
      last: a.date,
      due: a.due,
      site: a.site,
      note,
      item: product.id,
      name: product.name,
      unit: product.unit,
      qty: a.qty,
      waste: a.waste,
      parts: line.inputs,
      estimate: check(line.materialCost),
      finished: 0,
      rejected: 0,
      materials: 0,
      labour: 0,
      overhead: 0,
      wip: 0,
      absorbed: 0,
      status: "Planned"
    };
    next.jobs = [job2, ...jobs];
    return next;
  }
  const original = jobs.find((j) => j.id === a.id);
  if (!original || a.date < original.last)
    throw Error("Check job and posting date");
  const job = { ...original, last: a.date }, items = db.items.map((i) => ({ ...i }));
  const lines = [], movements = [];
  let value = 0, kind = "";
  function move(id, q, tags) {
    const i = items.find((i2) => i2.id === id);
    if (!i || i.service || !validQty(Math.abs(q)))
      throw Error("Check stock item and quantity");
    const line = {
      id,
      name: i.name,
      unit: i.unit,
      sku: i.sku,
      qty: Math.abs(q),
      rate: 0,
      batch: tags?.batch || "",
      serials: tags?.serials || "",
      expiry: tags?.expiry || ""
    };
    track(i, job.site, q, line, a.date, "Production");
    locate(i, job.site, q);
    i.stock = units(i.stock + q);
    if (!Number.isFinite(i.stock) || i.stock < 0)
      throw Error("Insufficient stock: " + i.name);
    movements.push({ id, q, code: line.serials || line.batch });
    return { i, line };
  }
  function row(line, cost) {
    check(cost);
    lines.push({
      ...line,
      price: Math.round(cost / line.qty),
      net: cost,
      tax: 0,
      part: 0
    });
    value = check(value + cost);
  }
  if (job.status === "Planned" && a.type === "cancel") {
    if (!note) throw Error("Enter cancellation reason");
    job.status = "Cancelled";
    job.reason = note;
    job.cancelledBy = user;
  } else if (job.status === "Planned" && a.type === "start") {
    kind = "Material issue";
    for (const part of job.parts) {
      const used = a.tags?.[part.id]?.actual ?? part.used;
      if (!validQty(used) || used !== part.used && !note)
        throw Error("Check usage and explain any difference from plan");
      const { i, line } = move(part.id, -used, a.tags?.[part.id]);
      row(line, Math.round(used * i.cost));
    }
    job.materials = value;
    job.wip = value;
    job.status = "In progress";
  } else if (job.status === "In progress" && a.type === "cost") {
    kind = "Production costs";
    const labour = check(a.labour), overhead = check(a.overhead);
    if (!(labour + overhead) || !note) throw Error("Enter cost and reference");
    for (const [name, amount] of [
      ["Labour", labour],
      ["Overhead", overhead]
    ])
      if (amount) row({ name, qty: 1, unit: "job", rate: 0 }, amount);
    job.labour = check(job.labour + labour);
    job.overhead = check(job.overhead + overhead);
    job.wip = check(job.wip + value);
  } else if (job.status === "In progress" && a.type === "finish") {
    const left = units(job.qty - job.finished);
    if (!validQty(a.qty) || a.qty > left || !a.checked)
      throw Error("Confirm quality and accepted quantity");
    if (a.final && a.qty < left && !note) throw Error("Explain rejected units");
    const final = a.final || a.qty === left;
    kind = "Finished goods";
    const { i, line } = move(job.item, a.qty, a.tags);
    const cost = final ? job.wip : Math.round(job.wip * (a.qty / left));
    row(line, cost);
    i.cost = check(
      Math.round((units(i.stock - a.qty) * i.cost + cost) / i.stock)
    );
    job.wip -= value;
    job.absorbed += value;
    job.finished = units(job.finished + a.qty);
    if (final) {
      job.status = "Completed";
      job.rejected = units(job.qty - job.finished);
    }
  } else if (job.status === "In progress" && a.type === "scrap" && role === "Owner") {
    if (!note) throw Error("Enter a write-off reason");
    kind = "Production scrap";
    job.rejected = units(job.qty - job.finished);
    row(
      { name: job.name, qty: job.rejected, unit: job.unit, rate: 0 },
      job.wip
    );
    job.wip = 0;
    job.status = "Written off";
  } else throw Error("Action unavailable for this job");
  next.jobs = jobs.map((j) => j === original ? job : j);
  if (kind) {
    const doc = {
      ...blank(kind),
      no: job.no + "-" + (1 + db.docs.filter((d) => d.jobId === job.id).length),
      jobId: job.id,
      jobName: job.name,
      warehouseName: warehouses(db).find((w) => w.id === job.site)?.name,
      operator: user,
      site: job.site,
      date: a.date,
      settings: db.settings,
      note,
      lines,
      movements,
      allocations: [],
      net: value,
      total: value,
      subtotal: value,
      tax: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      paid: 0,
      change: 0,
      time: Date.now()
    };
    next.items = items;
    next.docs = [doc, ...db.docs];
  }
  return next;
}
function productMargins(db) {
  const result = /* @__PURE__ */ new Map();
  for (const i of db.items)
    if (i.bom?.length || db.jobs?.some((j) => j.item === i.id))
      result.set(i.id, { name: i.name, qty: 0, revenue: 0, cost: 0 });
  for (const d of db.docs) {
    const sign = d.kind === "Sale" ? 1 : d.kind === "Sales return" ? -1 : 0;
    if (!sign) continue;
    for (const l of d.lines) {
      const row = result.get(l.id);
      if (row) {
        row.qty = units(row.qty + sign * l.qty);
        row.revenue += sign * l.net;
        row.cost += sign * Math.round((l.cost || 0) * l.qty);
      }
    }
  }
  return [...result.values()];
}
function salesProgress(db, order) {
  const shipments = db.docs.filter(
    (d) => d.kind === "Sale" && d.salesOrderId === order.id
  );
  const remaining = order.lines.map(
    (l, j) => units(
      l.qty - sum(
        shipments.flatMap((d) => d.lines).filter((r) => r.salesLine === j),
        (r) => r.qty
      )
    )
  );
  const closed = db.fulfilment?.closures?.find((c) => c.id === order.id);
  return {
    shipments,
    remaining,
    closed,
    status: closed ? "Closed" : remaining.every((n) => !n) ? "Delivered" : shipments.length ? "Partial" : "Open"
  };
}
function advanceLeft(docs, receipt) {
  if (receipt.kind !== "Receipt" || !Array.isArray(receipt.allocations))
    return 0;
  return receipt.total - sum(receipt.allocations, (p) => p.amount) - sum(
    docs.filter(
      (d) => d.kind === "Advance applied" && d.advanceId === receipt.id
    ),
    (d) => d.total
  );
}
function collections(db, today = date()) {
  const due = balances(db.docs);
  return db.docs.filter((d) => d.kind === "Sale" && due.get(d.id) > 0).map((d) => {
    const last = db.fulfilment?.notes?.find((n) => n.id === d.id);
    const days = d.dueDate ? Math.round((Date.parse(today) - Date.parse(d.dueDate)) / 864e5) : null;
    return {
      d,
      amount: due.get(d.id),
      last,
      followUpDue: last?.next ? last.next <= today : days !== null && days >= 0,
      days,
      status: days === null ? "No due date" : days > 0 ? days + " days overdue" : days === 0 ? "Due today" : "Upcoming"
    };
  }).sort((a, b) => (b.days ?? -Infinity) - (a.days ?? -Infinity));
}
function dispatchDraft(db, order, a) {
  if (order?.kind !== "Sales order" || a.date < order.date)
    throw Error("Check order and dispatch date");
  const { remaining, status } = salesProgress(db, order);
  if (!["Open", "Partial"].includes(status))
    throw Error("Order already fulfilled or closed");
  if (order.settings.tax !== db.settings.tax || order.settings.inclusive !== db.settings.inclusive)
    throw Error("Tax settings changed. Review this order first.");
  let discount = 0;
  const lines = order.lines.flatMap((l, j) => {
    const r = a.rows?.[j], qty = r?.qty ?? 0;
    if (!Number.isFinite(qty) || qty < 0 || qty > remaining[j] || units(qty) !== qty)
      throw Error("Check dispatch quantity for " + l.name);
    if (!qty) return [];
    const i = db.items.find((i2) => i2.id === l.id);
    if (!i || !!i.service !== !!l.service)
      throw Error("Review product " + l.name);
    const part = l.part || 0;
    discount += Math.round(part * remaining[j] / l.qty) - Math.round(part * (remaining[j] - qty) / l.qty);
    return [
      {
        ...l,
        salesLine: j,
        qty,
        cost: i.cost,
        batch: i.tracking ? r.batch || "" : i.batch,
        serials: r.serials || "",
        expiry: i.tracking ? "" : i.expiry
      }
    ];
  });
  return {
    ...blank("Sale"),
    party: order.party,
    site: order.site,
    inter: order.inter,
    place: order.place,
    method: "Credit",
    date: a.date,
    dueDate: a.dueDate,
    lines,
    discount: discount / 100,
    note: a.note || ""
  };
}
function fulfil(db, a, user, role) {
  if (!["Owner", "Manager"].includes(role))
    throw Error("Manager or owner required");
  const source = db.docs.find((d) => d.id === a.id);
  if (!source) throw Error("Document unavailable");
  const f = db.fulfilment || {}, next = { ...db, rev: db.rev + 1 };
  const note = String(a.note || "").trim();
  if (a.type === "follow") {
    if (!note || source.kind !== "Sale" || !(balances(db.docs).get(a.id) > 0))
      throw Error("Enter a note for an outstanding invoice");
    if (a.next) {
      openDate({}, a.next);
      if (a.next < date())
        throw Error("Choose today or a later follow-up date");
    }
    next.fulfilment = {
      ...f,
      notes: [
        { id: a.id, note, next: a.next, user, date: date() },
        ...f.notes || []
      ]
    };
    return next;
  }
  openDate(db, a.date);
  if (a.date < source.date) throw Error("Date precedes original document");
  if (a.type === "close") {
    if (!note || source.kind !== "Sales order" || !["Open", "Partial"].includes(salesProgress(db, source).status))
      throw Error("Select an open order and enter a reason");
    next.fulfilment = {
      ...f,
      closures: [{ id: a.id, note, date: a.date, user }, ...f.closures || []]
    };
    return next;
  }
  if (a.type === "advance") {
    const sale = db.docs.find((d2) => d2.id === a.invoice && d2.kind === "Sale");
    if (!sale || sale.party !== source.party || sale.date > a.date || !Number.isSafeInteger(a.amount) || a.amount <= 0 || a.amount > advanceLeft(db.docs, source) || a.amount > balances(db.docs).get(sale.id))
      throw Error("Check invoice, customer, date and available advance");
    const d = {
      ...blank("Advance applied"),
      no: "AA-" + String(
        db.docs.filter((d2) => d2.kind === "Advance applied").length + 1
      ).padStart(5, "0"),
      party: source.party,
      person: source.person,
      date: a.date,
      time: Date.now(),
      method: "Advance",
      settings: db.settings,
      net: 0,
      tax: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      total: a.amount,
      paid: 0,
      change: 0,
      advanceId: source.id,
      sourceNo: source.no,
      allocations: [{ id: sale.id, no: sale.no, amount: a.amount }],
      movements: [],
      note,
      operator: user
    };
    next.docs = [d, ...db.docs];
    return next;
  }
  if (a.type !== "dispatch") throw Error("Unknown action");
  guardShift(db, user, "Sale");
  const draft = dispatchDraft(db, source, a);
  const result = post(db, draft);
  const invoice = result.docs[0];
  const challan = post(db, {
    ...draft,
    id: uid(),
    kind: "Delivery challan",
    discount: invoice.discount,
    lines: invoice.lines
  }).docs[0];
  Object.assign(challan, {
    invoiceId: invoice.id,
    sourceNo: invoice.no,
    salesOrderId: source.id,
    orderNo: source.no,
    operator: user,
    dueDate: ""
  });
  Object.assign(invoice, {
    salesOrderId: source.id,
    orderNo: source.no,
    sourceNo: challan.no,
    operator: user
  });
  return { ...result, rev: next.rev, docs: [invoice, challan, ...db.docs] };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  activeShift,
  advanceLeft,
  available,
  balances,
  blank,
  books,
  buyingAction,
  calculate,
  cash,
  chart,
  collections,
  couponUses,
  date,
  diningTable,
  dispatchDraft,
  distribute,
  financeAction,
  fresh,
  fulfil,
  giftBalance,
  groups,
  gstWorking,
  guardShift,
  guardTable,
  jobAction,
  kitchenChanges,
  lotQty,
  materialPlan,
  money,
  openDate,
  orderAction,
  orderStatus,
  paise,
  payable,
  post,
  printOptions,
  printPapers,
  printThemes,
  productMargins,
  production,
  quote,
  reconcile,
  reorderPlan,
  reprice,
  rewardAction,
  rewardBalance,
  rupeeWords,
  salesProgress,
  shiftAction,
  splitOrder,
  stockHistory,
  sum,
  supplierPrices,
  taxKeys,
  tenderTotals,
  tier,
  types,
  uid,
  unassigned,
  updateProfile,
  validDay,
  validateFinance,
  voucher,
  warehouses
});
