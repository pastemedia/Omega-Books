import { nextNumber } from "./sequence";
// All engine amounts are signed integer paise. Debits are positive.
export const taxKeys = ["cgst", "sgst", "igst"];
export const groups = ["Assets", "Liabilities", "Equity", "Income", "Expenses"];
const builtins = {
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
    ...taxKeys.map((k) => "Input " + k.toUpperCase()),
  ],
  Liabilities: [
    "Payables",
    "Customer advances",
    "Gift vouchers",
    "Goods received not invoiced",
    "Loans",
    "Accrued expenses",
    ...taxKeys.map((k) => "Output " + k.toUpperCase()),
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
    "Salaries",
  ],
};
export function chart(db) {
  return new Map<string, string>([
    ...Object.entries(builtins).flatMap(([g, list]) =>
      list.map((n) => [n, g] as [string, string]),
    ),
    ...(db.finance?.accounts || []).map((a) => [a.name, a.group]),
  ]);
}
const total = (a, fn) => a.reduce((n, v) => n + fn(v), 0);
export const validDay = (d) =>
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;
export function openDate(db, date) {
  if (!validDay(date)) throw Error("Enter a valid posting date");
  if (db.finance?.lock && date <= db.finance.lock)
    throw Error("Books closed through " + db.finance.lock);
}
function validateEntry(lines, accounts) {
  if (
    !Array.isArray(lines) ||
    lines.length < 2 ||
    lines.some(
      (l) =>
        !accounts.has(l.account) ||
        !Number.isSafeInteger(l.amount) ||
        !l.amount,
    )
  )
    throw Error("Choose an account and enter one nonzero amount on each line");
  if (
    new Set(lines.map((l) => l.account)).size < 2 ||
    total(lines, (l) => l.amount) !== 0 ||
    !Number.isSafeInteger(total(lines, (l) => Math.abs(l.amount)))
  )
    throw Error("Debits and credits must balance across accounts");
}
export function financeAction(db, op, user, now = Date.now()) {
  const f = { accounts: [], entries: [], reviews: {}, lock: "", ...db.finance };
  const accounts = chart(db);
  let audit = "";
  if (op.type === "account") {
    const name = op.name?.trim();
    if (
      !name ||
      !groups.includes(op.group) ||
      [...accounts.keys()].some((n) => n.toLowerCase() === name.toLowerCase())
    )
      throw Error("Enter a unique account name and group");
    f.accounts = [...f.accounts, { name, group: op.group }];
    audit = "New account · " + name;
  } else if (op.type === "renameAccount") {
    const from = op.from?.trim(),
      name = op.name?.trim();
    const target = f.accounts.find((a) => a.name === from);
    if (!target) throw Error("Only custom accounts can be renamed");
    if (
      !name ||
      [...accounts.keys()].some(
        (n) => n !== from && n.toLowerCase() === name.toLowerCase(),
      )
    )
      throw Error("Enter a unique account name");
    if (
      f.entries.some((e) => e.lines.some((l) => l.account === from)) ||
      (f.banking?.rows || []).some((r) => r.account === from) ||
      (f.banking?.cheques || []).some((c) => c.account === from) ||
      db.docs.some((d) => d.bankAccount === from)
    )
      throw Error("Cannot rename an account that already has postings");
    f.accounts = f.accounts.map((a) => (a.name === from ? { ...a, name } : a));
    audit = "Renamed account · " + from + " → " + name;
  } else if (op.type === "deleteAccount") {
    const name = op.name?.trim();
    const target = f.accounts.find((a) => a.name === name);
    if (!target) throw Error("Only custom accounts can be deleted");
    if (
      f.entries.some((e) => e.lines.some((l) => l.account === name)) ||
      (f.banking?.rows || []).some((r) => r.account === name) ||
      (f.banking?.cheques || []).some((c) => c.account === name) ||
      db.docs.some((d) => d.bankAccount === name)
    )
      throw Error("Cannot delete an account that already has postings");
    f.accounts = f.accounts.filter((a) => a.name !== name);
    audit = "Deleted account · " + name;
  } else if (op.type === "portal") {
    const doc = db.docs.find((d) => d.kind === "Sale" && d.id === op.id);
    if (!doc) throw Error("Select a sales invoice");
    const old = f.portal?.[op.id];
    if (op.clear) {
      if (!old) throw Error("No reference recorded");
      if (old.nic) throw Error("Cannot clear NIC-issued references");
      const nextPortal = { ...f.portal };
      delete nextPortal[op.id];
      f.portal = nextPortal;
      audit =
        "Cleared external GST reference · " + doc.no + " · " + JSON.stringify(old);
    } else {
      const irn = op.irn?.trim() || "",
        eway = op.eway?.trim() || "";
      if (
        (!irn && !eway) ||
        (irn && (!doc.person?.gst || !/^[a-f0-9]{64}$/i.test(irn))) ||
        (eway && !/^\d{12}$/.test(eway))
      )
        throw Error(
          "Check registered buyer, 64-character IRN or 12-digit e-way number",
        );
      if (
        old?.nic &&
        ((old.irn && irn && old.irn !== irn) ||
          (old.eway && eway && old.eway !== eway))
      )
        throw Error("Cannot replace NIC references");
      if (
        Object.entries(f.portal || {}).some(
          ([id, r]: any) =>
            id !== op.id &&
            ((irn && r.irn?.toLowerCase() === irn.toLowerCase()) ||
              (eway && r.eway === eway)),
        )
      )
        throw Error("Reference already linked");
      f.portal = {
        ...f.portal,
        [op.id]: {
          ...old,
          irn: irn || old?.irn || "",
          eway: eway || old?.eway || "",
          user,
          now,
        },
      };
      audit =
        "External GST reference · " +
        doc.no +
        " · " +
        JSON.stringify(old || {}) +
        " → " +
        JSON.stringify(f.portal[op.id]);
    }
  } else if (op.type === "gstClassify") {
    const doc = db.docs.find(
      (d) => d.id === op.id && ["Sale", "Sales return"].includes(d.kind),
    );
    if (!doc) throw Error("Select an outward invoice or credit note");
    const kind = String(op.kind || "");
    if (
      kind &&
      !["nil_amt", "expt_amt", "ngsup_amt", "operator"].includes(kind)
    )
      throw Error("Check supply classification");
    const etin = String(op.etin || "").trim().toUpperCase();
    const nextClass = { ...(f.gstClassifications || {}) };
    if (!kind) delete nextClass[doc.id];
    else {
      if (kind === "operator" && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(etin))
        throw Error("Enter a valid 15-character operator GSTIN");
      nextClass[doc.id] = { kind, ...(kind === "operator" ? { etin } : {}), user, now };
    }
    f.gstClassifications = nextClass;
    audit = "GST classification · " + doc.no + " · " + (kind || "Taxable");
  } else if (op.type === "gstFix") {
    const doc = db.docs.find(
      (d) => d.id === op.id && ["Sale", "Sales return"].includes(d.kind),
    );
    if (!doc) throw Error("Select an outward invoice or credit note");
    const fixGst =
      op.gst !== undefined ? String(op.gst || "").trim().toUpperCase() : undefined;
    if (fixGst && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(fixGst))
      throw Error("Check GSTIN format");
    const lines = Array.isArray(op.lineFixes)
      ? op.lineFixes.map((lf) => ({
          index: Number(lf.index),
          ...(lf.hsn !== undefined ? { hsn: String(lf.hsn || "").trim() } : {}),
          ...(lf.unit !== undefined ? { unit: String(lf.unit || "").trim() } : {}),
        }))
      : [];
    const nextFixes = { ...(f.gstFixes || {}) };
    const existing = nextFixes[doc.id] || {};
    nextFixes[doc.id] = {
      ...existing,
      ...(fixGst !== undefined ? { gst: fixGst } : {}),
      ...(lines.length ? { lineFixes: lines } : {}),
      user,
      now,
    };
    f.gstFixes = nextFixes;
    audit = "GST metadata override · " + doc.no;
  } else if (op.type === "lock") {
    if (op.date && !validDay(op.date)) throw Error("Invalid closing date");
    const reopening = f.lock && (!op.date || op.date < f.lock);
    if (reopening && op.reason !== undefined && !String(op.reason).trim())
      throw Error("Enter a reason for reopening or moving the closing date back");
    const reason = String(op.reason || "").trim();
    f.lock = op.date || "";
    audit =
      (f.lock ? "Closed through " + f.lock : "Reopened books") +
      (reason ? " · " + reason : "");
  } else if (op.type === "review") {
    const doc = db.docs.find(
      (d) => d.id === op.id && ["Purchase", "Purchase return"].includes(d.kind),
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
        now,
      },
    };
    audit = "GST review · " + doc.no + " · " + op.status;
  } else if (["journal", "reverse"].includes(op.type)) {
    openDate(db, op.date);
    const reversal = op.type === "reverse";
    const original = reversal && f.entries.find((e) => e.no === op.no);
    if (
      reversal &&
      (!original ||
        original.reverses ||
        original.date > op.date ||
        f.entries.some((e) => e.reverses === op.no))
    )
      throw Error(
        "Choose an unreversed journal and a date on or after the original",
      );
    if (!op.note?.trim()) throw Error("Enter a narration");
    const lines = reversal
      ? original.lines.map((l) => ({ ...l, amount: -l.amount }))
      : op.lines.map(({ account, amount }) => ({ account, amount }));
    validateEntry(lines, accounts);
    const no = nextNumber(f.entries, "JV-", 5);
    const entry = {
      no,
      date: op.date,
      note: op.note.trim(),
      user,
      now,
      lines,
      reverses: reversal ? original.no : "",
    };
    f.entries = [...f.entries, entry];
    audit = no + " · " + entry.note;
  } else throw Error("Unsupported accounting action");
  return { data: { ...db, finance: f, rev: db.rev + 1 }, audit };
}
export function validateFinance(db) {
  if (db.finance === undefined) return;
  const f = db.finance;
  if (
    !Array.isArray(f?.entries) ||
    !Array.isArray(f.accounts) ||
    !f.reviews ||
    (f.lock && !validDay(f.lock)) ||
    f.accounts.some((a) => !groups.includes(a.group) || !a.name)
  )
    throw Error("Invalid accounting backup");
  const accounts = chart(db);
  if (
    new Set([...accounts.keys()].map((n) => n.trim().toLowerCase())).size !==
    chart({}).size + f.accounts.length
  )
    throw Error("Duplicate ledger account");
  const journalIds = new Set();
  for (const e of f.entries) {
    if (!validDay(e.date) || !e.no || journalIds.has(e.no))
      throw Error("Invalid journal");
    journalIds.add(e.no);
    validateEntry(e.lines, accounts);
  }
  if (f.portal) {
    const sales = new Set(
      db.docs.filter((d) => d.kind === "Sale").map((d) => d.id),
    );
    const irns = new Set(),
      bills = new Set();
    for (const [id, r] of Object.entries<any>(f.portal)) {
      const irn = r?.irn?.toLowerCase();
      if (
        !sales.has(id) ||
        (!irn && !r?.eway) ||
        (irn && (!/^[a-f0-9]{64}$/.test(irn) || irns.has(irn))) ||
        (r.eway && (!/^\d{12}$/.test(r.eway) || bills.has(r.eway)))
      )
        throw Error("Invalid GST reference");
      if (irn) irns.add(irn);
      if (r.eway) bills.add(r.eway);
    }
  }
  if (f.banking !== undefined) {
    const b = f.banking;
    for (const k of ["rows", "imports", "matches", "cheques"]) {
      if (!Array.isArray(b?.[k])) throw Error("Invalid bank register");
      const ids = new Set();
      for (const r of b[k]) {
        const id = k === "imports" ? r.batch : r.id;
        if (
          !id ||
          ids.has(id) ||
          (k !== "imports" && (!Number.isSafeInteger(r.amount) || !r.amount)) ||
          (k !== "matches" &&
            r.account !== "Bank" &&
            !f.accounts.some((a) => a.bank && a.name === r.account)) ||
          (["rows", "cheques"].includes(k) && !validDay(r.date))
        )
          throw Error("Invalid bank record");
        ids.add(id);
      }
    }
    const batches = new Map(b.imports.map((r) => [r.batch, r.account]));
    const rows = new Map();
    for (const row of b.rows) {
      if (
        batches.get(row.batch) !== row.account ||
        typeof row.ref !== "string" ||
        typeof row.detail !== "string"
      )
        throw Error("Invalid statement source");
      rows.set(row.id, { account: row.account, left: row.amount });
    }
    if (b.matches.length) {
      const entries = new Map();
      for (const l of books(db).ledger) {
        const id = JSON.stringify([l.account, l.id || l.no]);
        entries.set(id, (entries.get(id) || 0) + l.amount);
      }
      for (const m of b.matches) {
        const row = rows.get(m.row);
        const key = JSON.stringify([row?.account, m.entry]);
        const left = entries.get(key);
        if (
          !row ||
          !left ||
          Math.sign(m.amount) !== Math.sign(left) ||
          Math.sign(m.amount) !== Math.sign(row.left) ||
          Math.abs(m.amount) > Math.min(Math.abs(left), Math.abs(row.left))
        )
          throw Error("Invalid bank allocation");
        row.left -= m.amount;
        entries.set(key, left - m.amount);
      }
    }
  }
}
const saleKinds = ["Sale", "Sales return"],
  purchaseKinds = ["Purchase", "Purchase return"];
export function voucher(d) {
  const entries = [];
  function put(account, amount) {
    if (!Number.isSafeInteger(amount)) throw Error("Invalid amount in " + d.no);
    if (amount) entries.push({ account, amount });
  }
  const sale = saleKinds.includes(d.kind),
    purchase = purchaseKinds.includes(d.kind),
    sign = d.kind.endsWith("return") ? -1 : 1;
  function money(dir) {
    const split = Math.round(100 * (d.second || 0));
    const target = (n) => (n === "Bank" ? d.bankAccount || "Bank" : n);
    put(target(d.method), dir * (d.paid - split - (d.reward?.gift || 0)));
    if (d.reward?.gift) put("Gift vouchers", dir * d.reward.gift);
    put(target(d.secondary || "UPI"), dir * split);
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
    const services = total(d.lines, (l) => (l.service ? l.net : 0));
    put("Inventory", d.net - services);
    put("Purchased services", services);
    put("Goods received not invoiced", -d.net);
  } else if (d.kind === "Gift issue") {
    money(1);
    put("Gift vouchers", -d.total);
  } else if (sale || purchase) {
    money(sale ? sign : -sign);
    put(
      sale ? "Receivables" : "Payables",
      (sale ? sign : -sign) * (d.total - d.paid),
    );
    for (const key of taxKeys)
      put(
        (sale ? "Output " : "Input ") + key.toUpperCase(),
        (sale ? -sign : sign) * d[key],
      );
    if (sale) {
      put(sign === 1 ? "Sales" : "Sales returns", -sign * d.net);
      const cost = total(d.lines, (l) =>
        l.service ? 0 : Math.round((l.cost || 0) * l.qty),
      );
      put("Cost of goods sold", sign * cost);
      put("Inventory", -sign * cost);
    } else if (d.receiptId) {
      const grnNet = d.receiptNet ?? d.net;
      put("Goods received not invoiced", grnNet);
      put("Inventory variance", d.net - grnNet);
    } else {
      const services = total(d.lines, (l) => (l.service ? l.net : 0));
      put("Inventory", sign * (d.net - services));
      put("Purchased services", sign * services);
    }
  } else if (["Receipt", "Supplier payment"].includes(d.kind)) {
    const receipt = d.kind === "Receipt",
      dir = receipt ? 1 : -1;
    money(dir);
    const matched = d.allocations
      ? total(d.allocations, (l) => l.amount)
      : d.total;
    put(receipt ? "Receivables" : "Payables", -dir * matched);
    put(
      receipt ? "Customer advances" : "Supplier advances",
      -dir * (d.total - matched),
    );
  } else if (d.kind === "Expense") {
    money(-1);
    put("Operating expenses", d.total);
  } else if (d.kind === "Adjustment") {
    const change =
      total(d.lines, (l) =>
        l.service ? 0 : Math.round((l.cost || 0) * l.qty),
      ) * (d.reduce ? -1 : 1);
    put("Inventory", change);
    put("Inventory variance", -change);
  }
  // A production entry moves value within the one inventory control account.
  if (total(entries, (l) => l.amount) !== 0)
    throw Error("Unbalanced document " + d.no);
  return entries;
}
export function books(db, from = "", to = "") {
  const accounts = chart(db),
    ledger = [],
    issues = [];
  const rows = new Map<string, any>(
    [...accounts].map(([account, group]) => [
      account,
      { account, group, opening: 0, dr: 0, cr: 0, closing: 0 },
    ]),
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
          id: d.id,
        },
        lines,
      );
      if (["Receipt", "Supplier payment"].includes(d.kind) && !d.allocations)
        issues.push([
          d.no,
          "Legacy payment without allocation. Check control balance.",
        ]);
      if (
        saleKinds.includes(d.kind) &&
        d.lines.some((l) => !l.service && !l.cost)
      )
        issues.push([d.no, "Zero or missing stock cost. Check gross margin."]);
    } catch (e) {
      issues.push([d.no, "Excluded · " + e.message]);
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
        detail: (j.reverses ? j.reverses + " · " : "") + j.note,
      },
      j.lines,
    );
  }
  ledger.sort((a, b) => a.date.localeCompare(b.date) || a.time - b.time);
  const trial = [...rows.values()].filter((r) => r.opening || r.dr || r.cr);
  const group = (g, fn) =>
    total(
      trial.filter((r) => r.group === g),
      fn,
    );
  const period = (r) => r.dr - r.cr,
    close = (r) => r.closing;
  const income = 0 - group("Income", period),
    expenses = group("Expenses", period),
    profit = income - expenses;
  const prior =
    0 - group("Income", (r) => r.opening) - group("Expenses", (r) => r.opening);
  const assets = group("Assets", close),
    liabilities = 0 - group("Liabilities", close),
    equity = 0 - group("Equity", close) + profit + prior;
  const dr = total(trial, (r) => r.dr),
    cr = total(trial, (r) => r.cr);
  const stock = total(db.items, (i) =>
    i.service ? 0 : Math.round(i.stock * i.cost),
  );
  const gap =
    docs.length === db.docs.length
      ? stock - rows.get("Inventory").closing
      : null;
  if (gap)
    issues.push([
      "Inventory",
      "Stock value differs from the ledger. Verify opening balances, manual edits and cost rounding.",
    ]);
  for (const name of ["Cash", "Receivables", "Payables"])
    if (rows.get(name).closing * (name === "Payables" ? -1 : 1) < 0)
      issues.push([
        name,
        "Unexpected balance direction. Check opening entries, credits and settlements.",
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
    stock,
  };
}
export function gstWorking(db, from = "", to = "") {
  const docs = db.docs.filter(
    (d) =>
      [...saleKinds, ...purchaseKinds].includes(d.kind) &&
      (!from || d.date >= from) &&
      (!to || d.date <= to),
  );
  const outward = [],
    supplies = new Map(),
    sources = new Map();
  const summary = new Map(),
    hsn = new Map(),
    issues = [],
    checks = [];
  const amounts = { out: [0, 0, 0], input: [0, 0, 0], matched: [0, 0, 0] };
  for (const d of docs) {
    const sale = saleKinds.includes(d.kind),
      side = sale ? "Outward" : "Inward",
      sign = d.kind.endsWith("return") ? -1 : 1;
    const gst = d.person?.gst?.trim() || "",
      review = db.finance?.reviews?.[d.id] || { status: "Pending" };
    const segment = sale ? (gst ? "B2B" : "B2C") : review.status;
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
        d.kind,
      ]);
      if (sources.has(ref))
        flag("Possible duplicate supplier reference · " + sources.get(ref));
      else sources.set(ref, d.no);
    }
    if (d.kind.endsWith("return") && !d.sourceNo)
      flag("Verify original invoice for return");
    if (!d.tax && d.settings.tax === "Regular")
      flag("Classify nil, exempt or zero-rated supply manually");
    const regular = d.settings.tax === "Regular";
    const category = regular
      ? sale
        ? d.tax
          ? "Outward with GST"
          : "Outward without GST · review"
        : "Purchases · " + review.status
      : side + " · other scheme";
    if (!supplies.has(category))
      supplies.set(category, [category, 0, 0, 0, 0, 0, 0]);
    const section = supplies.get(category);
    for (const [i, k] of ["net", ...taxKeys, "tax", "total"].entries())
      section[i + 1] += sign * d[k];
    if (sale) {
      const rates = new Map();
      for (const l of d.lines) {
        if (!rates.has(l.rate)) rates.set(l.rate, [0, 0]);
        const r = rates.get(l.rate);
        r[0] += l.net;
        r[1] += l.tax;
      }
      let taxSoFar = 0,
        centralSoFar = 0;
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
          sign * (net + tax),
        ]);
      }
    }
    if (gst && !/^\d{2}[A-Z0-9]{13}$/.test(gst)) flag("Review GSTIN format");
    if (!d.settings.gst && d.tax) flag("Seller GSTIN missing");
    if (d.lines.some((l) => !l.hsn)) flag("Missing HSN / SAC");
    if (
      (d.inter && (d.cgst || d.sgst)) ||
      (!d.inter && d.igst) ||
      d.tax !== d.cgst + d.sgst + d.igst ||
      d.total !== d.net + d.tax ||
      total(d.lines, (l) => l.tax) !== d.tax ||
      total(d.lines, (l) => l.net) !== d.net
    )
      flag("Check tax split or document totals");
    if (d.settings.tax !== "Regular")
      flag("Separate non-regular scheme before filing");
    for (const l of d.lines) {
      const fields = [side, l.hsn || "Unclassified", l.unit || "", l.rate];
      const id = JSON.stringify(fields);
      if (!hsn.has(id)) hsn.set(id, [...fields, 0, 0, 0]);
      const r = hsn.get(id);
      r[4] = Math.round((r[4] + sign * l.qty) * 1000) / 1000;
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
    amounts,
  };
}
