import { nextNumber } from "./sequence";
import { openDate } from "./finance";
export const date = (d = new Date()) =>
  new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const uid = () => crypto.randomUUID();
export const money = (v: number) =>
  (v < 0 ? "-" : "") +
  "₹" +
  (Math.abs(v) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const paise = (v: any) => Math.round(+v * 100);
export const sum = (arr: any[], fn: (x: any) => number) =>
  arr.reduce((s, x) => s + fn(x), 0);
export const types = [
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
  "Sales order",
];
export const cash = ["Receipt", "Supplier payment", "Expense"];
export function blank(kind = "Sale") {
  return {
    kind,
    lines: [] as any[],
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
    date: date(),
  } as any;
}
export function calculate(x: any, s: any) {
  const subtotal = sum(x.lines, (l) =>
      x.kind === "Production" ? l.materialCost : Math.round(l.price * l.qty),
    ),
    discount = paise(x.discount);
  if (x.lines.some((l) => !(l.qty > 0)))
    throw Error("Check quantity");
  if (discount < 0 || discount > subtotal || !Number.isSafeInteger(subtotal))
    throw Error("Check discount and prices");
  let running = 0,
    allocated = 0;
  const lines = x.lines.map((l) => {
    if (!(l.qty > 0) || l.price < 0 || !(l.rate >= 0 && l.rate <= 100))
      throw Error("Check quantity, price and tax");
    const gross =
      x.kind === "Production" ? l.materialCost : Math.round(l.price * l.qty);
    running += gross;
    const part = subtotal
      ? Math.round((discount * running) / subtotal) - allocated
      : 0;
    allocated += part;
    const r =
      s.tax === "Regular" &&
      !["Production", "Adjustment", "KOT"].includes(x.kind)
        ? +l.rate
        : 0;
    const base = gross - part,
      tax = Math.round((base * r) / (s.inclusive ? 100 + r : 100)),
      net = base - (s.inclusive ? tax : 0);
    return { ...l, net, tax, part, rate: r };
  });
  const tax = sum(lines, (l) => l.tax),
    net = sum(lines, (l) => l.net),
    total = cash.includes(x.kind) ? paise(x.amount) : net + tax;
  if (!Number.isSafeInteger(total) || total < 0) throw Error("Invalid amount");
  return {
    subtotal,
    lines,
    tax,
    net,
    total,
    cgst: x.inter ? 0 : Math.floor(tax / 2),
    sgst: x.inter ? 0 : Math.ceil(tax / 2),
    igst: x.inter ? tax : 0,
  };
}
export function balances(docs: any[]) {
  const due = new Map<string, number>();
  for (const d of docs)
    if (["Sale", "Purchase"].includes(d.kind)) due.set(d.id, d.total - d.paid);
  for (const d of docs)
    for (const part of d.allocations || [])
      if (due.has(part.id)) due.set(part.id, due.get(part.id)! - part.amount);
  return due;
}
export function payable(docs: any[], due: Map<string, number>, x: any) {
  const kind = x.kind === "Receipt" ? "Sale" : "Purchase";
  return docs
    .filter(
      (d) =>
        d.kind === kind &&
        d.party === x.party &&
        d.date <= x.date &&
        (due.get(d.id) || 0) > 0,
    )
    .reverse()
    .sort((a, b) => a.date.localeCompare(b.date));
}
function allocate(docs, x, total) {
  const result: any[] = [];
  if (
    !["Receipt", "Supplier payment"].includes(x.kind) ||
    x.target === "advance"
  )
    return result;
  const due = balances(docs);
  for (const d of payable(docs, due, x)) {
    if (x.target && x.target !== d.id) continue;
    const amount = Math.min(total, due.get(d.id)!);
    result.push({ id: d.id, no: d.no, amount });
    total -= amount;
    if (!total) break;
  }
  if (total && x.target)
    throw Error("Check the party, invoice date and open balance");
  return result;
}
const units = (value: number) => Math.round(value * 1000) / 1000;
export function stockHistory(item, docs) {
  let balance = item.stock;
  const rows = [];
  for (const doc of docs) {
    for (const move of [...(doc.movements || [])].reverse()) {
      if (move.id !== item.id) continue;
      rows.push([doc.date, doc.no, doc.kind, move.q, balance]);
      balance = units(balance - move.q);
    }
  }
  rows.push(["", "", "Opening / prior edits", balance, balance]);
  return rows;
}
export function production(x, items) {
  if (x.kind !== "Production") return x;
  if (+x.discount || x.waste < 0 || !Number.isFinite(+x.waste || 0))
    throw Error("Check production inputs");
  const byId = new Map<string, any>(items.map((i) => [i.id, i]));
  const outputs = new Set(x.lines.map((l) => l.id));
  return {
    ...x,
    lines: x.lines.map((l) => {
      const product = byId.get(l.id);
      if (!product?.bom?.length || product.service || !(l.qty > 0))
        throw Error("Select a finished product with a recipe");
      const inputs = product.bom.map((part) => {
        const material = byId.get(part.id);
        if (
          !material ||
          material.service ||
          outputs.has(part.id) ||
          !(part.qty > 0)
        )
          throw Error("Use a separate component for " + product.name);
        const used = units(part.qty * l.qty * (1 + (+x.waste || 0) / 100));
        if (!used) throw Error("Material requirement is below 0.001 units");
        return {
          id: part.id,
          name: material.name,
          unit: material.unit,
          ...(l.components?.[part.id] && {
            batch: l.components[part.id].batch,
            serials: l.components[part.id].serials,
          }),
          used,
          cost: Math.round(used * (material.cost ?? 0)),
        };
      });
      const materialCost = sum(inputs, (p) => p.cost);
      return {
        ...l,
        bom: product.bom,
        inputs,
        materialCost,
        price: Math.round(materialCost / l.qty),
      };
    }),
  };
}
export function post(db: any, x: any) {
  return prepareDocument(db, x, false);
}
export function nicCandidate(db: any, x: any) {
  if (x.kind !== "Sale") throw Error("Choose a sale");
  return prepareDocument(db, x, true);
}
export function irpPreview(db: any, x: any) {
  if (x.kind !== "Sale") throw Error("Choose a sale");
  return prepareDocument(db, x, true).docs[0];
}
function prepareDocument(db: any, x: any, previewOnly: boolean) {
  if (
    x.bankAccount &&
    x.bankAccount !== "Bank" &&
    !db.finance?.accounts?.some((a) => a.bank && a.name === x.bankAccount)
  )
    throw Error("Unknown bank account");
  if (x.kind !== "KOT") openDate(db, x.date);
  if (!warehouses(db).some((w) => w.id === (x.site ?? "")))
    throw Error("Unknown warehouse");
  x = production(x, db.items);
  const t: any = quote(db, x),
    k = x.kind,
    items = db.items.slice(),
    person = db.parties.find((p) => p.id === x.party);
  if (x.salesOrderId || x.advanceId || x.invoiceId)
    throw Error("Use fulfilment controls");
  if (k === "Sales order" && !person) throw Error("Choose a customer");
  const deadline =
    k === "Sale" ? x.dueDate : k === "Sales order" ? x.promised : "";
  if (deadline) {
    openDate({}, deadline);
    if (deadline < x.date) throw Error("Due date precedes document date");
  }
  if (x.jobId) throw Error("Use production controls");
  if (x.receiptId || x.purchaseOrderId)
    throw Error("Use procurement for linked receipts");
  if (k === "Purchase order" && !person) throw Error("Choose a supplier");
  if (
    k === "Purchase" &&
    x.vendorRef?.trim() &&
    db.docs.some(
      (d) =>
        d.kind === k &&
        d.receiptId &&
        d.party === x.party &&
        d.vendorRef?.trim().toLowerCase() === x.vendorRef.trim().toLowerCase(),
    )
  )
    throw Error("Supplier reference already billed");
  if (db.docs.some((d) => d.id === x.id)) throw Error("Already posted");
  if (cash.includes(k) ? !t.total : !t.lines.length)
    throw Error("Enter an amount or add items");
  if (x.waste < 0 || !Number.isFinite(+x.discount))
    throw Error("Invalid amounts");
  if (!x.date) throw Error("Date required");
  if (!previewOnly && db.settings.irn && k === "Sale" && person?.gst)
    throw Error(
      "IRN required. Ask the owner to use Payment → E-invoice → NIC Direct.",
    );
  const gift = t.reward?.gift || 0;
  const paid =
    k === "Sales order"
      ? 0
      : x.method === "Credit"
        ? gift
        : x.paid === ""
          ? t.total
          : paise(x.paid) + gift;
  if (
    !Number.isSafeInteger(paid) ||
    paid < gift ||
    !Number.isSafeInteger(paise(x.second)) ||
    paise(x.second) < 0 ||
    paise(x.second) > Math.min(paid, t.total) - gift
  )
    throw Error("Invalid payment");
  if (
    !person &&
    (["Receipt", "Supplier payment"].includes(k) || paid < t.total)
  )
    throw Error("Choose a party");
  if (k === "Sale" && person?.limit && paid < t.total) {
    const balance = sum(
      db.docs.filter((d) => d.party === x.party),
      (d) =>
        d.kind === "Sale"
          ? d.total - d.paid
          : d.kind === "Sales return"
            ? d.paid - d.total
            : d.kind === "Receipt"
              ? -d.total
              : 0,
    );
    if (balance + t.total - paid > paise(person.limit))
      throw Error("Credit limit exceeded");
  }
  if (
    cash.includes(k) &&
    (x.method === "Credit" || paid !== t.total || x.lines.length)
  )
    throw Error("Record the actual payment amount in full");
  if (
    +x.second &&
    (x.method === (x.secondary || "UPI") ||
      !["Cash", "Card", "Bank", "UPI"].includes(x.secondary || "UPI"))
  )
    throw Error("Choose a different primary method for split payments");
  const allocations = allocate(db.docs, x, t.total);
  const movements: any[] = [];
  // Clone a product only on first write. Repeated lines must see prior changes.
  const positions =
    t.lines.length > 8
      ? new Map<any, number>(items.map((i, j) => [i.id, j]))
      : null;
  function itemById(id) {
    const j = positions
      ? positions.get(id)
      : items.findIndex((i) => i.id === id);
    if (j === undefined || j < 0) throw Error("Unknown item");
    if (items[j] === db.items[j]) items[j] = { ...items[j] };
    return items[j];
  }
  function move(id, q, line) {
    const i = itemById(id);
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
      ...(i.tracking ? { code: line.serials || line.batch } : {}),
    });
  }
  for (const l of t.lines) {
    const factor = {
      Sale: -1,
      Purchase: 1,
      "Sales return": 1,
      "Purchase return": -1,
      Production: 1,
      Adjustment: x.reduce ? -1 : 1,
    }[k];
    if (k === "Production") {
      for (const part of l.inputs) move(part.id, -part.used, part);
      const output = itemById(l.id);
      output.cost = Math.round(
        (output.stock * (output.cost ?? 0) + l.materialCost) /
          (output.stock + l.qty),
      );
    }
    if (k === "Purchase") {
      const input = itemById(l.id);
      if (input && !input.service)
        input.cost = Math.round(
          (input.stock * (input.cost ?? 0) + l.net) / (input.stock + l.qty),
        );
    }
    if (factor) move(l.id, factor * l.qty, l);
  }
  const y = +x.date.slice(0, 4) - (+x.date.slice(5, 7) < 4 ? 1 : 0),
    prefix =
      [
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
        "SO",
      ][types.indexOf(k)] +
      "-" +
      y +
      "-";
  const no = nextNumber(db.docs, prefix);
  const doc = {
    ...x,
    ...t,
    ...(k === "Purchase order" ? { approvalRequired: true } : {}),
    reward: t.reward,
    no,
    person,
    settings: db.settings,
    movements,
    allocations,
    paid: Math.min(paid, t.total),
    change: Math.max(0, paid - t.total),
    time: Date.now(),
  };
  return {
    ...db,
    items,
    docs: [doc, ...db.docs],
    held: db.held.filter((h) => h.id !== x.id),
  };
}
export function fresh(name: string, demo = false) {
  let db: any = {
    settings: {
      name,
      tax: "Regular",
      state: "Manipur",
      paper: "A4",
      template: "Minimal",
      industry: "Retail",
      terms: "Thank you for your business.",
    },
    rev: 0,
    docs: [],
    parties: [],
    items: [],
    held: [],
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
    "Spare Parts",
  ].map((name, i) => ({
    name,
    id: uid(),
    sku: "10" + String(i + 1).padStart(2, "0"),
    img:
      "img/" +
      [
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
        "Package",
      ][i] +
      ".png",
    price:
      [
        2499, 3999, 58000, 21900, 1850, 899, 32000, 650, 12500, 31900, 160, 220,
        210, 350, 80, 175, 500, 100,
      ][i] * 100,
    cost: 5000,
    stock: 500,
    unit: "pcs",
    rate: i >= 10 && i < 16 ? 5 : 18,
    category:
      i < 10
        ? "Electronics"
        : i < 16
          ? "Café"
          : i === 16
            ? "Services"
            : "Parts",
    service: i === 16,
  }));
  db.items[0].bom = [{ id: db.items[17].id, qty: 2 }];
  db.parties = [
    "Aarav Sharma",
    "Nina Kapoor",
    "Rohan Singh",
    "Meera Das",
    "Kabir Shah",
    "Ananya Roy",
  ].map((name) => ({ name, id: uid() }));
  for (let n = 59; n >= 0; n--) {
    const d = new Date();
    d.setDate(d.getDate() - Math.floor(n / 6));
    let i = [0, 1, 5, 4, 7, 0, 5, 0, 1, 10, 4, 7, 3, 5, 0, 1, 4][n % 17];
    db = post(db, {
      ...blank(n % 13 === 4 ? "Purchase" : "Sale"),
      date: date(d),
      party: db.parties[n % 6].id,
      method: ["UPI", "Cash", "Credit", "Card"][n % 4],
      lines: [{ ...db.items[i], qty: 1 + (n % 3) }],
    });
  }
  return db;
}

// Restaurant orders are held sales. Only issued invoices consume inventory.
export const diningTable = (s: string) => /^Table [1-9]\d*$/.test(s);
export function guardTable(db, x) {
  if (x.kind !== "Sale" || !diningTable(x.table)) return;
  if (
    db.held.some(
      (h) => h.kind === "Sale" && h.id !== x.id && h.table === x.table,
    )
  )
    throw Error("Table occupied. Recall its order first.");
}
export function kitchenChanges(x) {
  const before = new Map<string, any>((x.sent || []).map((l) => [l.id, l]));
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
export function splitOrder(db, x, counts) {
  if (x.coupon || x.giftCode || +x.points)
    throw Error("Apply codes and points after splitting the order");
  checkOrder(db, x);
  if (x.sent?.length && kitchenChanges(x).length)
    throw Error("Send outstanding kitchen changes before splitting");
  const selected = [],
    rest = [];
  x.lines.forEach((line, idx) => {
    const key =
      Object.prototype.hasOwnProperty.call(counts, String(idx))
        ? String(idx)
        : Object.prototype.hasOwnProperty.call(counts, `${line.id}::${idx}`)
          ? `${line.id}::${idx}`
          : line.id;
    const qty = Number(counts[key] || 0);
    if (
      !Number.isFinite(qty) ||
      qty < 0 ||
      qty > line.qty ||
      units(qty) !== qty
    )
      throw Error("Check the selected quantities");
    const serials = line.serials?.split(",").map((c) => c.trim());
    if (
      serials?.length &&
      (!Number.isInteger(qty) || serials.length !== line.qty)
    )
      throw Error("Check serials before splitting");
    if (qty)
      selected.push({
        ...line,
        qty,
        ...(serials ? { serials: serials.slice(0, qty).join(", ") } : {}),
      });
    if (qty < line.qty)
      rest.push({
        ...line,
        qty: units(line.qty - qty),
        ...(serials ? { serials: serials.slice(qty).join(", ") } : {}),
      });
  });
  if (!selected.length || !rest.length)
    throw Error("Choose part of the order and leave at least one item");
  const gross = (lines) => sum(lines, (l) => Math.round(l.qty * l.price));
  const total = gross(selected) + gross(rest);
  const discount = paise(x.discount);
  const share = total ? Math.round((discount * gross(selected)) / total) : 0;
  const bill = {
    ...x,
    lines: selected,
    discount: share / 100,
    sent: [],
    parentOrder: x.id,
  };
  const remaining = {
    ...x,
    lines: rest,
    discount: (discount - share) / 100,
    paid: "",
    method: "Cash",
    second: 0,
    sent: x.sent?.length ? rest : [],
  };
  // Splitting fractional items can create a rounding difference. Never overcharge.
  const original = calculate(x, db.settings).total;
  if (
    calculate(bill, db.settings).total +
      calculate(remaining, db.settings).total !==
    original
  )
    throw Error(
      "Rounding changes this total. Select different quantities or settle together.",
    );
  return { bill, remaining };
}
export function orderAction(db, op) {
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
    if (
      !diningTable(op.to) ||
      +op.to.slice(6) > (db.settings.tables || 10) ||
      op.to === x.table
    )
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
    const result = post(db, {
      ...bill,
      id,
      method: op.method,
      paid: "",
      second: 0,
    });
    result.docs[0].time = now;
    return { ...result, held: [remaining, ...kept] };
  }
  if (type !== "ticket" && type !== "void") throw Error("Unknown operation");
  const voided = type === "void";
  if (voided && !op.reason?.trim()) throw Error("Enter a cancellation reason");
  const lines = kitchenChanges(voided ? { ...x, lines: [] } : x);
  if (!lines.length) {
    if (voided) return { ...db, held: kept };
    throw Error(
      "No kitchen changes. Reprint from Restaurant history if needed.",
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
    guests: x.guests,
  });
  result.docs[0].time = now;
  const next = {
    ...base,
    sent: x.lines,
    stage: "Preparing",
    lastTicket: result.docs[0].no,
  };
  return {
    ...result,
    held: voided || !x.lines.length ? kept : [next, ...kept],
  };
}

export function tenderTotals(docs: any[]) {
  const totals = { Cash: 0, UPI: 0, Card: 0, Bank: 0 };
  for (const d of docs) {
    const sign = ["Gift issue", "Sale", "Receipt", "Purchase return"].includes(
      d.kind,
    )
      ? 1
      : ["Sales return", "Purchase", "Expense", "Supplier payment"].includes(
            d.kind,
          )
        ? -1
        : 0;
    if (!sign || !d.paid) continue;
    const extra = paise(d.second || 0);
    if (Object.hasOwn(totals, d.method))
      totals[d.method] += sign * (d.paid - extra - (d.reward?.gift || 0));
    if (extra && Object.hasOwn(totals, d.secondary || "UPI"))
      totals[d.secondary || "UPI"] += sign * extra;
  }
  return totals;
}

export const printPapers = [
  "A4",
  "A5",
  "A4 landscape",
  "A5 landscape",
  "80 mm",
  "58 mm",
];
export const printThemes = [
  "Minimal",
  "Classic GST",
  "Modern",
  "Compact",
  "Premium",
  "Retail POS",
  "Restaurant",
];
export function printOptions(settings, kind, paper?: string) {
  const profile = settings.printProfiles?.[kind] || {};
  const requested =
    paper ||
    profile.defaultPaper ||
    (kind === "KOT" ? "80 mm" : settings.paper);
  const size = printPapers.includes(requested) ? requested : "A4";
  const roll = size.endsWith("mm"),
    small = size.startsWith("A5");
  const config = profile.sizes?.[size] || {};
  const theme = config.template || settings.template;
  return {
    header: "Template",
    logoSize: "Medium",
    spacing: "Standard",
    gridStyle: "Template",
    columnOrder: "Standard",
    monochrome: false,
    contact: true,
    message: "",
    itemLabel: "",
    qtyLabel: "",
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
    template:
      kind === "KOT"
        ? "Kitchen ticket"
        : printThemes.includes(theme)
          ? theme
          : "Minimal",
  };
}
export function applyLayouts(settings, drafts, kind, design) {
  let next = settings;
  for (const [doc, papers] of Object.entries(drafts || {})) {
    const configs = Object.values(papers || {}).filter(Boolean);
    if (!configs.length) continue;
    const previous = printOptions(settings, doc).paper;
    for (const config of configs)
      next = updateProfile(next, doc, config);
    if (next.printProfiles?.[doc])
      next.printProfiles[doc].defaultPaper = previous;
  }
  return updateProfile(next, kind, design);
}
export function updateProfile(settings, kind, config) {
  const profiles = settings.printProfiles || {},
    profile = profiles[kind] || {};
  return {
    ...settings,
    printProfiles: {
      ...profiles,
      [kind]: {
        defaultPaper: config.paper,
        sizes: { ...profile.sizes, [config.paper]: config },
      },
    },
  };
}
export function rupeeWords(amount: number) {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw Error("Invalid amount");
  const small =
    "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen".split(
      " ",
    );
  const tens = "  Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety".split(
    " ",
  );
  function say(n: number): string {
    if (n < 20) return small[n];
    if (n < 100)
      return tens[Math.floor(n / 10)] + (n % 10 ? " " + small[n % 10] : "");
    const unit = n >= 1e7 ? 1e7 : n >= 1e5 ? 1e5 : n >= 1000 ? 1000 : 100;
    return (
      say(Math.floor(n / unit)) +
      " " +
      { 100: "Hundred", 1000: "Thousand", 100000: "Lakh", 10000000: "Crore" }[
        unit
      ] +
      (n % unit ? " " + say(n % unit) : "")
    );
  }
  const r = Math.floor(amount / 100),
    p = amount % 100;
  return (
    say(r) +
    (r === 1 ? " Rupee" : " Rupees") +
    (p ? " and " + say(p) + (p === 1 ? " Paisa" : " Paise") : "") +
    " Only"
  );
}
export * from "./finance";

export function warehouses(db) {
  return [{ id: "", name: "Main" }, ...(db.distribution?.sites || [])];
}
export function available(i, site = "") {
  return site
    ? (i.locations?.[site] ?? 0)
    : units(i.stock - sum(Object.values(i.locations || {}), Number));
}
function locate(i, site, q) {
  const next = units(available(i, site) + q);
  if (!Number.isFinite(next) || next < 0)
    throw Error("Insufficient stock: " + i.name + " in selected warehouse");
  if (site) i.locations = { ...i.locations, [site]: next };
}
export function distribute(db, a) {
  const { sites = [], rules = [], transfers = [] } = db.distribution || {};
  let distribution = { ...db.distribution, sites, rules, transfers },
    items = db.items;
  const item = items.find((i) => i.id === a.item);
  if (["track", "count"].includes(a.type)) return inventoryAction(db, a, item);
  if (a.type === "site") {
    const name = String(a.name || "").trim();
    if (
      !name ||
      name.length > 60 ||
      warehouses(db).some((s) => s.name.toLowerCase() === name.toLowerCase())
    )
      throw Error("Enter a unique warehouse name");
    distribution.sites = [...sites, { id: "W" + (sites.length + 1), name }];
  } else if (a.type === "renameWarehouse") {
    const name = String(a.name || "").trim();
    const target = sites.find((s) => s.id === a.id);
    if (
      !target ||
      !name ||
      name.length > 60 ||
      warehouses(db).some(
        (s) => s.id !== a.id && s.name.toLowerCase() === name.toLowerCase(),
      )
    )
      throw Error("Enter a unique warehouse name");
    distribution.sites = sites.map((s) => (s.id === a.id ? { ...s, name } : s));
  } else if (a.type === "transfer") {
    openDate(db, a.date);
    if (
      !item ||
      item.service ||
      a.from === a.to ||
      ![a.from, a.to].every((w) => warehouses(db).some((s) => s.id === w))
    )
      throw Error("Choose an item and two different warehouses");
    if (
      !(a.qty > 0) ||
      !Number.isSafeInteger(Math.round(a.qty * 1000)) ||
      units(a.qty) !== a.qty
    )
      throw Error("Use a positive quantity with up to three decimals");
    const copy = { ...item };
    if (available(item, a.from) < a.qty)
      throw Error("Insufficient stock: " + item.name);
    const tag = { ...a };
    track(copy, a.from, -a.qty, tag, a.date, "Transfer");
    track(copy, a.to, a.qty, tag, a.date, "Transfer");
    if (a.from) locate(copy, a.from, -a.qty);
    if (a.to) locate(copy, a.to, a.qty);
    items = items.map((i) => (i === item ? copy : i));
    distribution.transfers = [
      {
        ...a,
        no: nextNumber(transfers, "TR-", 1),
        name: item.name,
        unit: item.unit,
      },
      ...transfers,
    ];
  } else if (a.type === "rate" || a.type === "remove") {
    const rest = rules.filter((r) => {
      if (r.item === a.item && r.party === a.party && r.min === a.min)
        return false;
      if (
        a.type === "rate" &&
        a.replace &&
        r.item === a.replace.item &&
        r.party === a.replace.party &&
        r.min === a.replace.min
      )
        return false;
      return true;
    });
    if (a.type === "rate") {
      if (
        !item ||
        (a.party !== "" && !db.parties.some((p) => p.id === a.party)) ||
        !(a.min > 0) ||
        !Number.isFinite(a.min) ||
        units(a.min) !== a.min ||
        !Number.isSafeInteger(a.price) ||
        a.price <= 0
      )
        throw Error("Choose an item and enter a positive quantity and price");
      rest.unshift({
        item: a.item,
        party: a.party,
        min: a.min,
        price: a.price,
      });
    }
    distribution.rules = rest;
  } else throw Error("Invalid warehouse action");
  return { ...db, items, distribution };
}
export function tier(db, x, item, qty) {
  if (
    ![
      "Sale",
      "Quotation",
      "Proforma",
      "Delivery challan",
      "Sales order",
      "KOT",
    ].includes(x.kind)
  )
    return;
  return db.distribution?.rules
    ?.filter(
      (r) =>
        r.item === item.id && (!r.party || r.party === x.party) && qty >= r.min,
    )
    .sort((a, b) => Number(!!b.party) - Number(!!a.party) || b.min - a.min)[0];
}
export function reprice(db, x) {
  if (
    ![
      "Sale",
      "Quotation",
      "Proforma",
      "Delivery challan",
      "Sales order",
      "KOT",
    ].includes(x.kind)
  )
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
        priceTier: r
          ? (r.party ? "Customer" : "Wholesale") + " · " + r.min + "+"
          : "",
      };
    }),
  };
}

export function lotQty(i, site, code) {
  return i.lots?.find((l) => l.site === site && l.code === code)?.qty ?? 0;
}
export function unassigned(i, site) {
  return units(
    available(i, site) -
      sum(
        (i.lots || []).filter((l) => l.site === site),
        (l) => l.qty,
      ),
  );
}
function track(i, site, q, line, day, kind) {
  if (!i.tracking) {
    if (
      i.expiry &&
      i.expiry < day &&
      ["Sale", "Production"].includes(kind) &&
      q < 0
    )
      throw Error("Expired: " + i.name);
    return;
  }
  const serial = i.tracking === "Serial";
  const codes = String((serial ? line.serials : line.batch) || "")
    .split(",")
    .map((c) => c.trim());
  if (
    codes.some((c) => !c || c.length > 80) ||
    new Set(codes).size !== codes.length ||
    codes.length !== (serial ? Math.abs(q) : 1)
  )
    throw Error(
      i.name +
        ": enter " +
        (serial ? "one unique serial per unit" : "one batch per line"),
    );
  const lots = (i.lots || []).map((l) => ({ ...l }));
  const knownCodes = new Map<string, any>(),
    localCodes = new Map<string, any>(),
    inStock = new Set();
  for (const lot of lots) {
    if (!knownCodes.has(lot.code)) knownCodes.set(lot.code, lot);
    if (lot.site === site) localCodes.set(lot.code, lot);
    if (lot.qty > 0) inStock.add(lot.code);
  }
  for (const code of codes) {
    const known = knownCodes.get(code);
    const lot = localCodes.get(code);
    if (serial && q > 0 && inStock.has(code))
      throw Error("Serial already in stock: " + code);
    if (serial && known && kind === "Purchase")
      throw Error("Serial already recorded. Use a return.");
    const expiry = known?.expiry ?? (line.expiry || "");
    if (expiry) openDate({}, expiry);
    if (known && q > 0 && line.expiry && line.expiry !== expiry)
      throw Error("Expiry differs for " + code);
    if (
      expiry &&
      expiry < day &&
      q < 0 &&
      ["Sale", "Production"].includes(kind)
    )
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
    line.expiry =
      codes.length === 1 ? lots.find((l) => l.code === codes[0]).expiry : "";
  } else line.batch = codes[0];
  i.lots = lots;
}
function inventoryAction(db, a, item) {
  if (!item || item.service || !warehouses(db).some((w) => w.id === a.site))
    throw Error("Select a product and warehouse");
  openDate(db, a.date);
  const copy = { ...item },
    line = { batch: a.batch, serials: a.serials, expiry: a.expiry };
  if (a.type === "track") {
    if (
      !["Batch", "Serial"].includes(a.mode) ||
      (item.tracking && item.tracking !== a.mode)
    )
      throw Error("Check tracking mode");
    if (
      !(a.qty >= 0) ||
      !Number.isFinite(a.qty) ||
      units(a.qty) !== a.qty ||
      a.qty > unassigned(item, a.site) ||
      (!a.qty && item.tracking)
    )
      throw Error("Check unassigned quantity");
    if (
      a.mode === "Serial" &&
      warehouses(db).some((w) => !Number.isSafeInteger(available(item, w.id)))
    )
      throw Error("Serial tracking requires whole units in every warehouse");
    copy.tracking = a.mode;
    if (a.qty) track(copy, a.site, a.qty, line, a.date, "Opening");
    return { ...db, items: db.items.map((i) => (i === item ? copy : i)) };
  }
  const code = item.tracking === "Serial" ? a.serials?.trim() : a.batch?.trim();
  if (item.tracking && (!code || code.includes(",")))
    throw Error("Count one batch or serial at a time");
  const before = item.tracking
    ? lotQty(item, a.site, code)
    : available(item, a.site);
  if (
    !Number.isFinite(a.qty) ||
    a.qty < 0 ||
    units(a.qty) !== a.qty ||
    (item.tracking === "Serial" && ![0, 1].includes(a.qty)) ||
    !a.note?.trim()
  )
    throw Error("Check count and enter a reason");
  if (item.tracking && unassigned(item, a.site) > 0)
    throw Error("Assign remaining stock before counting");
  if (
    !a.id ||
    !Number.isSafeInteger(a.time) ||
    db.distribution?.counts?.some((c) => c.id === a.id)
  )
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
      note: "Stock count · " + a.note,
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
          ...line,
        },
      ],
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
        ...(db.distribution?.counts || []),
      ],
    },
  };
}

export function activeShift(db) {
  const s = db?.shifts?.[0];
  return s && !s.closed ? s : null;
}
export function guardShift(db, user, kind) {
  const shift = activeShift(db);
  if (
    shift &&
    shift.user !== user &&
    [
      "Gift issue",
      "Sale",
      "Purchase",
      "Sales return",
      "Purchase return",
      ...cash,
    ].includes(kind)
  )
    throw Error(
      "Drawer assigned to " + shift.user + ". Close that shift first.",
    );
}
export function reconcile(db, shift) {
  const end = shift.end ?? db.docs.length;
  if (end > db.docs.length || end < shift.start || shift.start < 0)
    throw Error("Invalid shift history");
  const docs = db.docs
    .slice(db.docs.length - end, db.docs.length - shift.start)
    .filter((d) =>
      [
        "Gift issue",
        "Sale",
        "Purchase",
        "Sales return",
        "Purchase return",
        ...cash,
      ].includes(d.kind),
    );
  const tenders = tenderTotals(docs);
  const sales = sum(docs, (d) =>
    d.kind === "Sale" ? d.total : d.kind === "Sales return" ? -d.total : 0,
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
    variance: shift.counted == null ? null : shift.counted - expected,
  };
}
export function shiftAction(db, op, user, role, now = Date.now()) {
  const current = activeShift(db),
    shifts = db.shifts || [];
  const amount = op.amount,
    note = String(op.note || "").trim();
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    amount > 1e12 ||
    note.length > 250
  )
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
          moves: [],
        },
        ...shifts,
      ],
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
      note,
    };
  } else if (["in", "out"].includes(op.type)) {
    if (!amount || !note) throw Error("Enter an amount and a reason");
    if (op.type === "out" && amount > expected)
      throw Error("Insufficient drawer cash");
    next = {
      ...current,
      moves: [
        { time: now, note, amount: op.type === "out" ? -amount : amount },
        ...current.moves,
      ],
    };
  } else throw Error("Shift already open");
  return { ...db, rev: db.rev + 1, shifts: [next, ...shifts.slice(1)] };
}

export function rewardBalance(db, party) {
  return sum(
    db.docs.filter((d) => d.party === party && d.reward),
    (d) => d.reward.earned - d.reward.used,
  );
}
const codeOf = (v) =>
  String(v || "")
    .trim()
    .toUpperCase();
export function giftBalance(db, code) {
  const key = codeOf(code);
  return sum(db.docs, (d) =>
    d.kind === "Gift issue" && d.giftId === key
      ? d.total
      : d.reward?.giftCode === key
        ? -d.reward.gift
        : 0,
  );
}
export function couponUses(db, code) {
  return db.docs.filter((d) => d.reward?.coupon === code).length;
}
export function rewardAction(db, a, user, now = Date.now()) {
  const { members = [], coupons = [] } = db.rewards || {};
  const next = { ...db, rev: db.rev + 1 };
  const code = codeOf(a.code);
  const valid = (n) => Number.isSafeInteger(n) && n > 0 && n <= 1e10;
  if (a.type === "member") {
    if (
      !db.parties.some((p) => p.id === a.party) ||
      !Number.isInteger(a.rate) ||
      a.rate < 0 ||
      a.rate > 10000 ||
      !valid(a.step) ||
      a.step < 100
    )
      throw Error("Select a customer and check discount and earning rate");
    next.rewards = {
      members: [
        { party: a.party, rate: a.rate, step: a.step, active: !!a.active },
        ...members.filter((m) => m.party !== a.party),
      ],
      coupons,
    };
  } else {
    if (!/^[A-Z0-9_-]{3,32}$/.test(code))
      throw Error("Use 3–32 letters, digits, dashes or underscores");
    const existing = coupons.find((c) => c.code === code);
    if (a.type === "disable" && existing) {
      next.rewards = {
        members,
        coupons: coupons.map((c) =>
          c === existing ? { ...c, disabled: true } : c,
        ),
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
      if (
        !valid(a.limit) ||
        !Number.isSafeInteger(a.min) ||
        a.min < 0 ||
        (a.percent && a.amount > 10000)
      )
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
            limit: a.limit,
          },
          ...coupons,
        ],
      };
    } else if (a.type === "gift") {
      guardShift(db, user, "Gift issue");
      openDate(db, date());
      if (!["Cash", "Card", "UPI", "Bank"].includes(a.method))
        throw Error("Payment method required");
      const d = {
        ...blank("Gift issue"),
        no: nextNumber(db.docs, "GV-", 1),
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
        issuedBy: user,
      };
      next.docs = [d, ...db.docs];
    } else throw Error("Unknown rewards action");
  }
  return next;
}
export function quote(db, x) {
  const sale = x.kind === "Sale",
    returned = x.kind === "Sales return";
  if (returned) {
    const t = calculate(x, db.settings);
    if (!x.rewardSource) return t;
    const original = db.docs.find(
      (d) =>
        d.kind === "Sale" &&
        d.id === x.rewardSource &&
        d.party === x.party &&
        d.reward,
    );
    if (!original || x.date < original.date)
      throw Error("Check original rewards invoice and return date");
    const past = db.docs.filter(
      (d) => d.kind === "Sales return" && d.reward?.source === original.id,
    );
    const history = past.flatMap((d) => d.lines);
    const qty = (lines, id) =>
      units(
        sum(
          lines.filter((l) => l.id === id),
          (l) => l.qty,
        ),
      );
    const value = (lines) =>
      sum(
        original.lines,
        (l) =>
          (Math.round(l.price * l.qty) * qty(lines, l.id)) /
          qty(original.lines, l.id),
      );
    const all = [...history, ...t.lines];
    for (const l of t.lines)
      if (qty(all, l.id) > qty(original.lines, l.id))
        throw Error("Return quantity exceeds original sale");
    if (sum(past, (d) => d.total) + t.total > original.total)
      throw Error("Return exceeds invoice value. Check original discounts.");
    const undo = (n) =>
      original.subtotal
        ? Math.round((n * value(history)) / original.subtotal) -
          Math.round((n * value(all)) / original.subtotal)
        : 0;
    return {
      ...t,
      reward: {
        source: original.id,
        earned: undo(original.reward.earned),
        used: undo(original.reward.used),
        membership: 0,
        coupon: "",
        saving: 0,
        gift: 0,
        giftCode: "",
      },
    };
  }
  const member = db.rewards?.members?.find(
    (m) => m.party === x.party && m.active,
  );
  const coupon = codeOf(x.coupon),
    giftCode = codeOf(x.giftCode),
    used = Number(x.points || 0);
  if (!sale || (!member && !coupon && !giftCode && !used))
    return calculate(x, db.settings);
  const manual = paise(x.manualDiscount ?? x.discount);
  const base = calculate({ ...x, discount: manual / 100 }, db.settings);
  const remaining = base.subtotal - manual;
  const membership =
    sale && member ? Math.round((remaining * member.rate) / 10000) : 0;
  let saving = 0,
    gift = 0;
  if (coupon) {
    const c = db.rewards?.coupons?.find((c) => c.code === coupon);
    if (
      !sale ||
      !c ||
      c.disabled ||
      (c.expiry && (c.expiry < x.date || c.expiry < date())) ||
      couponUses(db, coupon) >= c.limit
    )
      throw Error("Coupon unavailable or expired");
    if (remaining - membership < c.min)
      throw Error("Coupon minimum " + money(c.min));
    saving = Math.min(
      remaining - membership,
      c.percent
        ? Math.round(((remaining - membership) * c.amount) / 10000)
        : c.amount,
    );
    if (!saving) throw Error("No coupon discount available");
  }
  if (
    used &&
    (!sale ||
      !member ||
      !Number.isSafeInteger(used) ||
      used < 0 ||
      used > rewardBalance(db, x.party))
  )
    throw Error("Check available points");
  const discount = (manual + membership + saving + used * 100) / 100;
  const t = calculate({ ...x, discount }, db.settings);
  if (giftCode) {
    const v = db.docs.find(
      (d) => d.kind === "Gift issue" && d.giftId === giftCode,
    );
    if (
      !sale ||
      !v ||
      x.date < v.date ||
      (v.expiry && (v.expiry < x.date || v.expiry < date()))
    )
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
      remaining: gift ? giftBalance(db, giftCode) - gift : 0,
    },
  };
}

function linked(rows, key) {
  const index = new Map<any, any[]>();
  for (const r of rows) {
    if (r[key] == null) continue;
    if (!index.has(r[key])) index.set(r[key], []);
    index.get(r[key]).push(r);
  }
  return index;
}
function remainingLines(order, documents, key) {
  const used = new Map();
  for (const d of documents)
    for (const l of d.lines) used.set(l[key], (used.get(l[key]) || 0) + l.qty);
  return order.lines.map((l, i) => units(l.qty - (used.get(i) || 0)));
}
export function procurementIndex(db) {
  const legacy = new Map();
  for (const d of db.docs) {
    if (d.kind !== "Purchase" || !d.note?.trim().startsWith("From ")) continue;
    const key = JSON.stringify([d.party, d.note.trim().slice(5)]);
    if (!legacy.has(key)) legacy.set(key, d);
  }
  return {
    legacy,
    events: linked(db.buying?.events || [], "order"),
    receipts: linked(
      db.docs.filter((d) => d.kind === "Goods receipt"),
      "purchaseOrderId",
    ),
  };
}
export function orderStatus(db, order, index = procurementIndex(db)) {
  const events = index.events.get(order.id) || [],
    receipts = index.receipts.get(order.id) || [];
  const remaining = remainingLines(order, receipts, "orderLine");
  const legacy =
    !order.approvalRequired &&
    !events.length &&
    index.legacy.get(JSON.stringify([order.party, order.no]));
  if (legacy)
    return {
      events,
      receipts,
      remaining: remaining.map(() => 0),
      status: "Previously converted",
      legacy,
    };
  const status = remaining.every((q) => !q)
    ? "Received"
    : events[0]?.type === "close"
      ? "Closed"
      : events[0]?.type === "reject"
        ? "Rejected"
        : receipts.length
          ? "Partial"
          : events.length
            ? "Approved"
            : "Pending";
  return { events, receipts, remaining, status };
}
function priceIndex(db, wanted) {
  const index = new Map<any, Map<any, any>>();
  function bucket(id) {
    if (!index.has(id)) index.set(id, new Map());
    return index.get(id);
  }
  for (const d of db.docs) {
    if (d.kind !== "Purchase" || !d.party) continue;
    const totals = new Map();
    for (const l of d.lines) {
      if (!wanted.has(l.id) || bucket(l.id).get(d.party)?.date >= d.date)
        continue;
      const t = totals.get(l.id) || { net: 0, qty: 0 };
      t.net += l.net;
      t.qty += l.qty;
      totals.set(l.id, t);
    }
    for (const [id, t] of totals)
      bucket(id).set(d.party, {
        party: d.party,
        date: d.date,
        source: d.no,
        price: Math.round(t.net / t.qty),
      });
  }
  const today = date();
  for (const o of db.buying?.offers || [])
    if (wanted.has(o.item) && (!o.expiry || o.expiry >= today))
      bucket(o.item).set(o.party, { ...o, source: "Quote" });
  return index;
}
function sortedPrices(prices) {
  return prices ? [...prices.values()].sort((a, b) => a.price - b.price) : [];
}
export function supplierPrices(db, item) {
  return sortedPrices(priceIndex(db, new Set([item])).get(item));
}
export function reorderPlan(db, site) {
  const pending = new Map(),
    index = procurementIndex(db);
  for (const d of db.docs.filter(
    (d) => d.kind === "Purchase order" && (d.site || "") === site,
  )) {
    const { status, remaining } = orderStatus(db, d, index);
    if (!["Pending", "Approved", "Partial"].includes(status)) continue;
    d.lines.forEach((l, j) =>
      pending.set(l.id, units((pending.get(l.id) || 0) + remaining[j])),
    );
  }
  const rows = db.items
    .filter((i) => !i.service)
    .map((i) => {
      const stock = available(i, site),
        level = i.reorder ?? 5,
        incoming = pending.get(i.id) || 0;
      const qty = units(Math.max(1, level * 2) - stock - incoming);
      return {
        i,
        stock,
        level,
        incoming,
        qty,
      };
    })
    .filter((r) => r.stock + r.incoming <= r.level && r.qty > 0);
  if (!rows.length) return [];
  const prices = priceIndex(db, new Set(rows.map((r) => r.i.id)));
  return rows.map((r) => ({
    ...r,
    offer: sortedPrices(prices.get(r.i.id))[0],
  }));
}
export function buyingAction(db, a, user, role) {
  if (!["Owner", "Manager"].includes(role))
    throw Error("Manager or owner required");
  const { events = [], offers = [] } = db.buying || {};
  const next = { ...db, rev: db.rev + 1 };
  if (a.type === "quote") {
    if (
      !db.items.some((i) => i.id === a.item) ||
      !db.parties.some((p) => p.id === a.party) ||
      !Number.isSafeInteger(a.price) ||
      a.price <= 0
    )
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
          date: date(),
        },
        ...offers.filter((o) => o.party !== a.party || o.item !== a.item),
      ],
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
    if (
      db.docs.some(
        (d) =>
          d.receiptId === source.id ||
          (d.kind === "Purchase" &&
            d.party === source.party &&
            d.vendorRef?.trim().toLowerCase() === ref.toLowerCase()),
      )
    )
      throw Error("Receipt or supplier reference already billed");
    const y = +a.date.slice(0, 4) - (+a.date.slice(5, 7) < 4 ? 1 : 0);
    const prefix = "PUR-" + y + "-";
    const no = nextNumber(db.docs, prefix);
    let billTotals: any = {};
    if (Array.isArray(a.prices) && a.prices.length === source.lines.length) {
      const updatedLines = source.lines.map((l, idx) => {
        const nextPrice = Number(a.prices[idx]);
        if (!Number.isSafeInteger(nextPrice) || nextPrice < 0)
          throw Error("Check supplier bill unit prices");
        return { ...l, price: nextPrice };
      });
      const calc = calculate(
        {
          ...source,
          kind: "Purchase",
          discount: a.discount ?? source.discount ?? 0,
          lines: updatedLines,
        },
        source.settings,
      );
      billTotals = {
        lines: calc.lines,
        subtotal: calc.subtotal,
        net: calc.net,
        tax: calc.tax,
        cgst: calc.cgst,
        sgst: calc.sgst,
        igst: calc.igst,
        total: calc.total,
        discount: a.discount ?? source.discount ?? 0,
        ...(calc.net !== source.net ? { receiptNet: source.net } : {}),
      };
    }
    const bill = {
      ...source,
      ...billTotals,
      kind: "Purchase",
      no,
      id: uid(),
      receiptId: source.id,
      sourceNo: source.no,
      date: a.date,
      time: Date.now(),
      method: "Credit",
      paid: 0,
      vendorRef: ref,
      movements: [],
      note:
        "Matched to " +
        source.no +
        " · " +
        source.sourceNo +
        (billTotals.receiptNet !== undefined
          ? " (variance " + money(billTotals.net - source.net) + ")"
          : ""),
    };
    next.docs = [bill, ...db.docs];
    return next;
  }
  if (source?.kind !== "Purchase order") throw Error("Select a purchase order");
  const { remaining, status } = orderStatus(db, source);
  if (a.type !== "receive") {
    if (role !== "Owner") throw Error("Owner approval required");
    if (!(
      (status === "Pending" && ["approve", "reject"].includes(a.type)) ||
      (["Partial", "Approved"].includes(status) && a.type === "close")
    ))
      throw Error("Order status changed");
    const note = String(a.note || "").trim();
    if (a.type !== "approve" && !note) throw Error("Enter a reason");
    if (a.type === "approve" && !source.person)
      throw Error("Recreate this order with a supplier");
    next.buying = {
      offers,
      events: [
        { order: a.id, type: a.type, note, user, time: Date.now() },
        ...events,
      ],
    };
    return next;
  }
  if (
    !["Approved", "Partial"].includes(status) ||
    !source.person ||
    a.date < source.date
  )
    throw Error("Check approval and receipt date");
  if (
    source.settings.inclusive !== db.settings.inclusive ||
    source.settings.tax !== db.settings.tax
  )
    throw Error("Tax settings changed. Review the order first.");
  let discount = 0;
  const lines = source.lines.flatMap((l, j) => {
    const input = a.rows?.[j],
      qty = input?.qty ?? 0;
    if (
      !Number.isFinite(qty) ||
      qty < 0 ||
      qty > remaining[j] ||
      units(qty) !== qty
    )
      throw Error("Check receipt quantity for " + l.name);
    if (!qty) return [];
    const i = db.items.find((i) => i.id === l.id);
    if (!i || !!i.service !== !!l.service)
      throw Error("Check product type for " + l.name);
    const part = l.part || 0;
    discount +=
      Math.round((part * remaining[j]) / l.qty) -
      Math.round((part * (remaining[j] - qty)) / l.qty);
    return [
      {
        ...l,
        qty,
        orderLine: j,
        batch: input.batch || "",
        expiry: input.expiry || "",
        serials: input.serials || "",
      },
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
    note: String(a.note || "").trim(),
  });
  const no = nextNumber(db.docs, "GRN-", 5);
  receipt.docs[0] = {
    ...receipt.docs[0],
    kind: "Goods receipt",
    no,
    sourceNo: source.no,
    purchaseOrderId: source.id,
    receivedBy: user,
  };
  receipt.rev = next.rev;
  return receipt;
}

export function materialPlan(db, site) {
  const totals = new Map<string, any>();
  for (const job of db.jobs || []) {
    if (job.status !== "Planned" || job.site !== site) continue;
    for (const part of job.parts) {
      const row = totals.get(part.id) || {
        id: part.id,
        name: part.name,
        unit: part.unit,
        required: 0,
        stock: 0,
        short: 0,
      };
      row.required = units(row.required + part.used);
      totals.set(part.id, row);
    }
  }
  return [...totals.values()].map((row) => {
    const i = db.items.find((i) => i.id === row.id);
    const stock = i ? available(i, site) : 0;
    return { ...row, stock, short: Math.max(0, units(row.required - stock)) };
  });
}

export function jobAction(db, a, user, role) {
  if (
    !["Manager", "Owner"].includes(role) ||
    db.settings.manufacturing === false
  )
    throw Error("Manufacturing unavailable");
  const jobs = db.jobs || [],
    next = { ...db, rev: db.rev + 1 };
  const validQty = (q) =>
    Number.isFinite(q) &&
    q > 0 &&
    units(q) === q &&
    Number.isSafeInteger(Math.round(q * 1000));
  const check = (n) => {
    if (!Number.isSafeInteger(n) || n < 0)
      throw Error("Check production costs");
    return n;
  };
  const note = String(a.note || "").trim();
  openDate(db, a.date);
  if (a.type === "plan") {
    const product = db.items.find((i) => i.id === a.item);
    if (
      !product ||
      !validQty(a.qty) ||
      !warehouses(db).some((w) => w.id === a.site) ||
      !Number.isFinite(a.waste) ||
      a.waste < 0
    )
      throw Error("Check product, quantity, allowance and warehouse");
    if (a.due) {
      openDate({}, a.due);
      if (a.due < a.date) throw Error("Due date precedes order");
    }
    const line = production(
      {
        ...blank("Production"),
        waste: a.waste,
        lines: [{ id: a.item, qty: a.qty }],
      },
      db.items,
    ).lines[0];
    if (
      line.inputs.some((p) => !validQty(p.used)) ||
      new Set(line.inputs.map((p) => p.id)).size !== line.inputs.length
    )
      throw Error("Check recipe quantities");
    const job = {
      id: uid(),
      no: nextNumber(jobs, "WO-", 5),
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
      status: "Planned",
    };
    next.jobs = [job, ...jobs];
    return next;
  }
  const original = jobs.find((j) => j.id === a.id);
  if (!original || a.date < original.last)
    throw Error("Check job and posting date");
  const job = { ...original, last: a.date },
    items = db.items.map((i) => ({ ...i }));
  const lines = [],
    movements = [];
  let value = 0,
    kind = "";
  function move(id, q, tags) {
    const i = items.find((i) => i.id === id);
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
      expiry: tags?.expiry || "",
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
      part: 0,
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
      if (!validQty(used) || (used !== part.used && !note))
        throw Error("Check usage and explain any difference from plan");
      const { i, line } = move(part.id, -used, a.tags?.[part.id]);
      row(line, Math.round(used * i.cost));
    }
    job.materials = value;
    job.wip = value;
    job.status = "In progress";
  } else if (job.status === "In progress" && a.type === "cost") {
    kind = "Production costs";
    const labour = check(a.labour),
      overhead = check(a.overhead);
    if (!(labour + overhead) || !note) throw Error("Enter cost and reference");
    for (const [name, amount] of [
      ["Labour", labour],
      ["Overhead", overhead],
    ] as const)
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
      Math.round((units(i.stock - a.qty) * i.cost + cost) / i.stock),
    );
    job.wip -= value;
    job.absorbed += value;
    job.finished = units(job.finished + a.qty);
    if (final) {
      job.status = "Completed";
      job.rejected = units(job.qty - job.finished);
    }
  } else if (
    job.status === "In progress" &&
    a.type === "scrap" &&
    role === "Owner"
  ) {
    if (!note) throw Error("Enter a write-off reason");
    kind = "Production scrap";
    job.rejected = units(job.qty - job.finished);
    row(
      { name: job.name, qty: job.rejected, unit: job.unit, rate: 0 },
      job.wip,
    );
    job.wip = 0;
    job.status = "Written off";
  } else throw Error("Action unavailable for this job");
  next.jobs = jobs.map((j) => (j === original ? job : j));
  if (kind) {
    const doc = {
      ...blank(kind),
      no: nextNumber(db.docs, job.no + "-", 1),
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
      time: Date.now(),
    };
    next.items = items;
    next.docs = [doc, ...db.docs];
  }
  return next;
}
export function productMargins(db) {
  const result = new Map<string, any>();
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

export function fulfilmentIndex(db) {
  return {
    shipments: linked(
      db.docs.filter((d) => d.kind === "Sale"),
      "salesOrderId",
    ),
    closures: linked(db.fulfilment?.closures || [], "id"),
  };
}
export function salesProgress(db, order, index = fulfilmentIndex(db)) {
  const shipments = index.shipments.get(order.id) || [];
  const remaining = remainingLines(order, shipments, "salesLine");
  const closed = index.closures.get(order.id)?.[0];
  return {
    shipments,
    remaining,
    closed,
    status: closed
      ? "Closed"
      : remaining.every((n) => !n)
        ? "Delivered"
        : shipments.length
          ? "Partial"
          : "Open",
  };
}
export function advanceIndex(docs) {
  const applied = new Map();
  for (const d of docs)
    if (d.kind === "Advance applied")
      applied.set(d.advanceId, (applied.get(d.advanceId) || 0) + d.total);
  return applied;
}
export function advanceLeft(docs, receipt, applied = advanceIndex(docs)) {
  if (receipt.kind !== "Receipt" || !Array.isArray(receipt.allocations))
    return 0;
  return (
    receipt.total -
    sum(receipt.allocations, (p) => p.amount) -
    (applied.get(receipt.id) || 0)
  );
}
export function collections(db, today = date()) {
  const due = balances(db.docs),
    notes = linked(db.fulfilment?.notes || [], "id");
  return db.docs
    .filter((d) => d.kind === "Sale" && due.get(d.id) > 0)
    .map((d) => {
      const last = notes.get(d.id)?.[0];
      const days = d.dueDate
        ? Math.round((Date.parse(today) - Date.parse(d.dueDate)) / 86400000)
        : null;
      return {
        d,
        amount: due.get(d.id),
        last,
        followUpDue: last?.next
          ? last.next <= today
          : days !== null && days >= 0,
        days,
        status:
          days === null
            ? "No due date"
            : days > 0
              ? days + " days overdue"
              : days === 0
                ? "Due today"
                : "Upcoming",
      };
    })
    .sort((a, b) => (b.days ?? -Infinity) - (a.days ?? -Infinity));
}
export function dispatchDraft(db, order, a) {
  if (order?.kind !== "Sales order" || a.date < order.date)
    throw Error("Check order and dispatch date");
  const { remaining, status } = salesProgress(db, order);
  if (!["Open", "Partial"].includes(status))
    throw Error("Order already fulfilled or closed");
  if (
    order.settings.tax !== db.settings.tax ||
    order.settings.inclusive !== db.settings.inclusive
  )
    throw Error("Tax settings changed. Review this order first.");
  let discount = 0;
  const lines = order.lines.flatMap((l, j) => {
    const r = a.rows?.[j],
      qty = r?.qty ?? 0;
    if (
      !Number.isFinite(qty) ||
      qty < 0 ||
      qty > remaining[j] ||
      units(qty) !== qty
    )
      throw Error("Check dispatch quantity for " + l.name);
    if (!qty) return [];
    const i = db.items.find((i) => i.id === l.id);
    if (!i || !!i.service !== !!l.service)
      throw Error("Review product " + l.name);
    const part = l.part || 0;
    discount +=
      Math.round((part * remaining[j]) / l.qty) -
      Math.round((part * (remaining[j] - qty)) / l.qty);
    return [
      {
        ...l,
        salesLine: j,
        qty,
        cost: i.cost,
        batch: i.tracking ? r.batch || "" : i.batch,
        serials: r.serials || "",
        expiry: i.tracking ? "" : i.expiry,
      },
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
    note: a.note || "",
  };
}
export function fulfil(db, a, user, role) {
  if (!["Owner", "Manager"].includes(role))
    throw Error("Manager or owner required");
  const source = db.docs.find((d) => d.id === a.id);
  if (!source) throw Error("Document unavailable");
  const f = db.fulfilment || {},
    next = { ...db, rev: db.rev + 1 };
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
        ...(f.notes || []),
      ],
    };
    return next;
  }
  openDate(db, a.date);
  if (a.date < source.date) throw Error("Date precedes original document");
  if (a.type === "close") {
    if (
      !note ||
      source.kind !== "Sales order" ||
      !["Open", "Partial"].includes(salesProgress(db, source).status)
    )
      throw Error("Select an open order and enter a reason");
    next.fulfilment = {
      ...f,
      closures: [{ id: a.id, note, date: a.date, user }, ...(f.closures || [])],
    };
    return next;
  }
  if (a.type === "advance") {
    const sale = db.docs.find((d) => d.id === a.invoice && d.kind === "Sale");
    if (
      !sale ||
      sale.party !== source.party ||
      sale.date > a.date ||
      !Number.isSafeInteger(a.amount) ||
      a.amount <= 0 ||
      a.amount > advanceLeft(db.docs, source) ||
      a.amount > balances(db.docs).get(sale.id)
    )
      throw Error("Check invoice, customer, date and available advance");
    const d = {
      ...blank("Advance applied"),
      no: nextNumber(db.docs, "AA-", 5),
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
      operator: user,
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
    lines: invoice.lines,
  }).docs[0];
  Object.assign(challan, {
    invoiceId: invoice.id,
    sourceNo: invoice.no,
    salesOrderId: source.id,
    orderNo: source.no,
    operator: user,
    dueDate: "",
  });
  Object.assign(invoice, {
    salesOrderId: source.id,
    orderNo: source.no,
    sourceNo: challan.no,
    operator: user,
  });
  return { ...result, rev: next.rev, docs: [invoice, challan, ...db.docs] };
}
export * from "./banking";
export * from "./migration";
export * from "./gst-export";
