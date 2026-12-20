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
  balances: () => balances,
  blank: () => blank,
  calculate: () => calculate,
  cash: () => cash,
  date: () => date,
  fresh: () => fresh,
  money: () => money,
  paise: () => paise,
  payable: () => payable,
  post: () => post,
  production: () => production,
  stockHistory: () => stockHistory,
  sum: () => sum,
  types: () => types,
  uid: () => uid
});
module.exports = __toCommonJS(model_exports);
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
  "KOT"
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
  const tax = sum(lines, (l) => l.tax), net = sum(lines, (l) => l.net), total = cash.includes(x.kind) ? paise(x.amount) : net + tax;
  if (!Number.isSafeInteger(total) || total < 0) throw Error("Invalid amount");
  return {
    subtotal,
    lines,
    tax,
    net,
    total,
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
function allocate(docs, x, total) {
  const result = [];
  if (!["Receipt", "Supplier payment"].includes(x.kind) || x.target === "advance")
    return result;
  const due = balances(docs);
  for (const d of payable(docs, due, x)) {
    if (x.target && x.target !== d.id) continue;
    const amount = Math.min(total, due.get(d.id));
    result.push({ id: d.id, no: d.no, amount });
    total -= amount;
    if (!total) break;
  }
  if (total && x.target)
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
  x = production(x, db.items);
  const t = calculate(x, db.settings), k = x.kind, items = db.items.map((i) => ({ ...i })), person = db.parties.find((p) => p.id === x.party);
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
  const paid = x.method === "Credit" ? 0 : x.paid === "" ? t.total : paise(x.paid);
  if (!Number.isSafeInteger(paid) || paid < 0 || paise(x.second) < 0 || paise(x.second) > Math.min(paid, t.total))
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
  if (x.method === "UPI" && +x.second)
    throw Error("Choose a different primary method for split payments");
  const allocations = allocate(db.docs, x, t.total);
  const movements = [];
  function move(id, q) {
    const i = items.find((v) => v.id === id);
    if (!i) throw Error("Unknown item");
    if (i.service) return;
    if (!Number.isFinite(q) || units(q) !== q || !q)
      throw Error("Use up to three decimal places for stock");
    i.stock = units(+i.stock + q);
    if (!Number.isFinite(i.stock) || i.stock < 0)
      throw Error("Insufficient stock: " + i.name);
    movements.push({ id, q });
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
      for (const part of l.inputs) move(part.id, -part.used);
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
    if (factor) move(l.id, factor * l.qty);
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
    "KT"
  ][types.indexOf(k)] + "-" + y + "-";
  const no = prefix + String(1 + db.docs.filter((d) => d.no.startsWith(prefix)).length).padStart(
    4,
    "0"
  );
  const doc = {
    ...x,
    ...t,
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
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  balances,
  blank,
  calculate,
  cash,
  date,
  fresh,
  money,
  paise,
  payable,
  post,
  production,
  stockHistory,
  sum,
  types,
  uid
});
