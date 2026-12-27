import Papa from "papaparse";
import { books, financeAction, validDay, openDate } from "./finance";
import {
  blank,
  date,
  post,
  uid,
  sum,
  activeShift,
  shiftAction,
  guardShift,
} from "./model";

export const bankNames = (db) => [
  "Bank",
  ...(db.finance?.accounts || []).filter((a) => a.bank).map((a) => a.name),
];
export const liquid = (db) => ["Cash", "UPI", "Card", ...bankNames(db)];
const amountOK = (n) => Number.isSafeInteger(n) && n > 0 && n <= 1e13;
export function parseAmount(value) {
  const s = String(value ?? "")
    .trim()
    .replace(/^₹\s*/, "");
  if (!s || s === "-") return 0;
  if (
    !/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(
      s,
    )
  )
    throw Error("Invalid amount " + s);
  const n = Math.round(Number(s.replaceAll(",", "")) * 100);
  if (n && !amountOK(Math.abs(n))) throw Error("Amount out of range");
  return n;
}
const key = (r) =>
  JSON.stringify([
    r.date,
    r.amount,
    r.ref.trim().toUpperCase(),
    r.detail.trim().toUpperCase(),
  ]);
const monthMap: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", sept: "09", oct: "10", nov: "11", dec: "12",
};
function parseBankDate(rawDate: string) {
  const s = String(rawDate || "").trim();
  if (validDay(s)) return s;
  let m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) return m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2})$/);
  if (m)
    return "20" + m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
  m = s.match(/^(\d{1,2})[\s/-]+([A-Za-z]{3,4})[\s/-]+(\d{2,4})$/);
  if (m) {
    const mon = monthMap[m[2].toLowerCase()];
    const yr = m[3].length === 2 ? "20" + m[3] : m[3];
    if (mon) return yr + "-" + mon + "-" + m[1].padStart(2, "0");
  }
  return s;
}
function matchColumns(header: string[]) {
  const headings = header.map((s) =>
    String(s || "")
      .toLowerCase()
      .replace(/[^a-z]/g, ""),
  );
  const col = (...names: string[]) =>
    headings.findIndex((n) => names.includes(n));
  const day = col(
    "date",
    "txndate",
    "txndt",
    "transactiondate",
    "valuedate",
    "valuedt",
    "postingdate",
  );
  const desc = col(
    "description",
    "narration",
    "narrationdescription",
    "particulars",
    "remarks",
    "details",
    "transactionremarks",
  );
  const ref = col(
    "reference",
    "ref",
    "refno",
    "utr",
    "transactionid",
    "chequeno",
    "chqrefno",
    "chqno",
    "chequerefno",
    "referenceno",
  );
  const signed = col("amount", "signedamount", "amountinr", "amountrs", "txnamount");
  const dr = col(
    "debit",
    "debitinr",
    "debitrs",
    "withdrawal",
    "withdrawalamt",
    "withdrawalamtinr",
    "withdrawalamtrs",
    "debitamount",
    "debitamountinr",
    "dr",
    "dramt",
  );
  const cr = col(
    "credit",
    "creditinr",
    "creditrs",
    "deposit",
    "depositamt",
    "depositamtinr",
    "depositamtrs",
    "creditamount",
    "creditamountinr",
    "cr",
    "cramt",
  );
  const drcr = col("drcr", "crdr", "type", "transactiontype", "ind");
  return { day, desc, ref, signed, dr, cr, drcr };
}
export function parseStatement(raw, prior = [], mapping?: any) {
  if (typeof raw !== "string" || raw.length > 5000000)
    throw Error("Choose a CSV up to 5 MB");
  const parsed = Papa.parse<string[]>(raw, {
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", ";", "\t"],
  });
  if (parsed.errors.length) throw Error(parsed.errors[0].message);
  const allRows = parsed.data;
  if (!allRows.length || allRows.length > 20025)
    throw Error("Choose 1–20,000 statement rows");
  let headerIdx = mapping?.headerRow ?? -1;
  let cols = mapping?.day !== undefined ? mapping : null;
  if (headerIdx < 0) {
    for (let i = 0; i < Math.min(25, allRows.length); i++) {
      const m = matchColumns(allRows[i]);
      if (m.day >= 0 && (m.desc >= 0 || m.ref >= 0) && (m.signed >= 0 || (m.dr >= 0 && m.cr >= 0))) {
        headerIdx = i;
        cols = m;
        break;
      }
      if (m.signed >= 0 && (m.dr >= 0 || m.cr >= 0)) {
        headerIdx = i;
        cols = m;
        break;
      }
    }
  }
  if (headerIdx < 0) {
    headerIdx = 0;
    cols = matchColumns(allRows[0]);
  }
  const header = allRows[headerIdx];
  const data = allRows.slice(headerIdx + 1);
  if (!data.length || data.length > 20000)
    throw Error("Choose 1–20,000 statement rows");
  const { day, desc, ref, signed, dr, cr, drcr = -1 } = cols;
  if (signed >= 0 && (dr >= 0 || cr >= 0))
    throw Error("Choose one amount format per file");
  if (day < 0 || (desc < 0 && ref < 0) || (signed < 0 && (dr < 0 || cr < 0)))
    throw Error(
      "Use Date, Description, Reference and either Amount or Debit and Credit",
    );
  if (signed >= 0 && dr < 0 && cr < 0 && drcr >= 0)
    throw Error(
      "Convert to signed amounts or separate debit and credit columns first",
    );
  const seen = new Map();
  for (const r of prior) seen.set(key(r), (seen.get(key(r)) || 0) + 1);
  const occurrences = new Map();
  const rows: any[] = [],
    errors: string[] = [];
  data.forEach((row, j) => {
    const lineNo = headerIdx + j + 2;
    const joined = row.map((c) => String(c ?? "").trim()).join(" ").trim();
    if (
      !joined ||
      /^(total|grand total|closing balance|opening balance|end of statement|statement summary|generated on|\*+)/i.test(
        joined,
      )
    )
      return;
    if (
      row.length < header.length &&
      !String(row[day] ?? "").trim() &&
      !String(row[ref] ?? "").trim()
    )
      return;
    try {
      if (row.length !== header.length) {
        if (!String(row[day] ?? "").trim()) return;
        throw Error("Unexpected column count");
      }
      const iso = parseBankDate(row[day]);
      const debit = dr >= 0 ? parseAmount(row[dr]) : 0,
        credit = cr >= 0 ? parseAmount(row[cr]) : 0;
      if (debit < 0 || credit < 0 || (debit && credit))
        throw Error("Check debit and credit");
      const amount =
        dr >= 0 && cr >= 0 ? credit - debit : parseAmount(row[signed]);
      const r = {
        date: iso,
        detail: desc >= 0 ? row[desc]?.trim() || "" : "",
        ref: ref >= 0 ? row[ref]?.trim() || "" : "",
        amount,
        line: lineNo,
      };
      if (!validDay(iso) || !amount || (!r.detail && !r.ref))
        throw Error("Check date, amount and reference");
      const k = key(r),
        number = (occurrences.get(k) || 0) + 1;
      occurrences.set(k, number);
      rows.push({
        ...r,
        duplicate: number <= (seen.get(k) || 0),
        repeated: number > 1,
      });
    } catch (e) {
      if (errors.length < 50) errors.push("Row " + lineNo + " · " + e.message);
    }
  });
  if (errors.length) {
    throw Error(
      errors.slice(0, 5).join("; ") +
        (errors.length > 5 ? ` (+${errors.length - 5} more errors)` : ""),
    );
  }
  if (!rows.length) throw Error("No valid statement rows found");
  return rows;
}
export function bankReport(db, account, to = "") {
  const report = books(db, "", to),
    b = db.finance?.banking || {};
  const statement = (b.rows || [])
    .filter((r) => r.account === account && (!to || r.date <= to))
    .map((r) => ({ ...r, left: r.amount }));
  const entries = new Map<string, any>();
  for (const l of report.ledger.filter((l) => l.account === account)) {
    const id = l.id || l.no;
    const row = entries.get(id) || { ...l, id, amount: 0, left: 0 };
    row.amount += l.amount;
    row.left = row.amount;
    entries.set(id, row);
  }
  const byId = new Map<string, any>(statement.map((r) => [r.id, r]));
  const matches = [];
  for (const m of b.matches || []) {
    const r = byId.get(m.row),
      l = entries.get(m.entry);
    if (!r || !l) continue;
    r.left -= m.amount;
    l.left -= m.amount;
    matches.push({ ...m, ref: r.ref || r.detail, no: l.no, date: r.date });
  }
  const ledger = [...entries.values()].filter((l) => l.amount);
  return {
    statement,
    ledger,
    matches,
    closing: report.rows.get(account)?.closing || 0,
    bookOpen: sum(ledger, (l) => l.left),
    bankOpen: sum(statement, (r) => r.left),
  };
}
export function cashFlow(db, from = "", to = "") {
  const r = books(db, from, to),
    names = liquid(db),
    lines = new Map<string, any>();
  for (const l of r.ledger.filter((l) => names.includes(l.account))) {
    const id = l.id || l.no;
    const row = lines.get(id) || { ...l, amount: 0 };
    row.amount += l.amount;
    lines.set(id, row);
  }
  const rows = [...lines.values()].filter((l) => l.amount);
  const opening = sum(names, (n) => r.rows.get(n).opening),
    closing = sum(names, (n) => r.rows.get(n).closing);
  return {
    rows,
    opening,
    closing,
    inflow: sum(rows, (l) => Math.max(l.amount, 0)),
    outflow: sum(rows, (l) => Math.max(-l.amount, 0)),
  };
}
export function bankAction(db, op, user) {
  const { action, account, amount } = op;
  const b = {
    rows: [],
    matches: [],
    cheques: [],
    imports: [],
    ...(db.finance?.banking || {}),
  };
  const bank = bankNames(db);
  let next = db;
  let audit = "Banking · " + action + " · " + (account || "");
  if (action === "account") {
    next = financeAction(
      db,
      { type: "account", group: "Assets", name: op.name },
      user,
    ).data;
    next.finance.accounts.at(-1).bank = true;
    audit += " " + op.name.trim();
  } else if (action === "transfer") {
    const { from, to, note } = op;
    if (
      from === to ||
      ![from, to].every((n) => liquid(db).includes(n)) ||
      !amountOK(amount) ||
      !note?.trim()
    )
      throw Error("Choose different accounts, amount and reference");
    if ([from, to].includes("Cash") && activeShift(db)) {
      if (op.date !== date())
        throw Error("Use today for an open drawer transfer");
      next = shiftAction(
        db,
        {
          type: from === "Cash" ? "out" : "in",
          amount,
          note: "Transfer · " + note,
        },
        user,
        "Owner",
      );
    }
    const result = financeAction(
      next,
      {
        type: "journal",
        date: op.date,
        note: "Transfer · " + note,
        lines: [
          { account: from, amount: -amount },
          { account: to, amount },
        ],
      },
      user,
    );
    next = result.data;
    audit = result.audit;
  } else {
    if (!bank.includes(account)) throw Error("Select a bank account");
    if (action === "import") {
      const prior = b.rows.filter((r) => r.account === account);
      const rows = parseStatement(op.raw, prior, op.mapping).filter((r) => !r.duplicate);
      if (!rows.length) throw Error("All rows already imported");
      const batch = uid();
      b.imports = [
        {
          batch,
          account,
          name: op.file,
          now: Date.now(),
          user,
          count: rows.length,
        },
        ...b.imports,
      ];
      b.rows = [
        ...b.rows,
        ...rows.map((r) => ({ ...r, id: uid(), batch, account })),
      ];
      audit += " · " + rows.length + " rows";
    } else if (action === "removeImport") {
      const target = b.imports.find(
        (i) => i.batch === op.batch && i.account === account,
      );
      if (!target) throw Error("Import batch not found");
      const ids = new Set(
        b.rows.filter((r) => r.batch === target.batch).map((r) => r.id),
      );
      if (b.matches.some((m) => ids.has(m.row)))
        throw Error("Unmatch rows from this import first");
      b.rows = b.rows.filter((r) => r.batch !== target.batch);
      b.imports = b.imports.filter((i) => i.batch !== target.batch);
      audit += " · removed " + target.name + " (" + target.count + " rows)";
    } else if (action === "match" || action === "undo") {
      const r = bankReport(db, account);
      const original =
        action === "undo" ? r.matches.find((m) => m.id === op.id) : null;
      if (action === "undo" && !original) throw Error("Match not found");
      const row = r.statement.find((l) => l.id === (original?.row || op.row)),
        entry = r.ledger.find((l) => l.id === (original?.entry || op.entry));
      if (!row || !entry)
        throw Error("Select a statement row and ledger entry");
      openDate(db, row.date);
      openDate(db, entry.date);
      if (original) b.matches = b.matches.filter((m) => m.id !== original.id);
      else {
        if (
          !amountOK(amount) ||
          Math.sign(row.left) !== Math.sign(entry.left) ||
          amount > Math.min(Math.abs(entry.left), Math.abs(row.left))
        )
          throw Error("Check direction and remaining amounts");
        b.matches = [
          {
            id: uid(),
            row: row.id,
            entry: entry.id,
            amount: amount * Math.sign(row.left),
            user,
            now: Date.now(),
          },
          ...b.matches,
        ];
      }
      audit += " · " + entry.no + " · " + row.line;
    } else if (action === "cheque") {
      const number = String(op.number || "").trim();
      if (
        !number ||
        !amountOK(amount) ||
        !validDay(op.date) ||
        !["Received", "Issued"].includes(op.direction) ||
        !db.parties.some((p) => p.id === op.party)
      )
        throw Error("Check cheque details");
      if (
        b.cheques.some(
          (c) =>
            c.account === account &&
            c.number === number &&
            c.direction === op.direction &&
            (op.direction === "Issued" || c.party === op.party),
        )
      )
        throw Error("Cheque already registered");
      b.cheques = [
        {
          id: uid(),
          account,
          number,
          party: op.party,
          amount,
          direction: op.direction,
          date: op.date,
          note: op.note,
          status: "Pending",
          user,
        },
        ...b.cheques,
      ];
      audit += " · " + number;
    } else if (action === "resolve") {
      const c = b.cheques.find(
        (c) =>
          c.id === op.id && c.account === account && c.status === "Pending",
      );
      if (!c || !["Cleared", "Bounced", "Cancelled"].includes(op.status))
        throw Error("Select a pending cheque");
      openDate(db, op.date);
      if (op.date > date()) throw Error("Resolution date is in the future");
      if (op.status === "Cleared") {
        if (op.date < c.date) throw Error("Clearance precedes cheque date");
        const kind =
          c.direction === "Received" ? "Receipt" : "Supplier payment";
        next = post(db, {
          ...blank(kind),
          method: "Bank",
          bankAccount: account,
          party: c.party,
          date: op.date,
          amount: c.amount / 100,
          note: "Cheque " + c.number,
          target: op.target || "",
        });
      } else if (!op.note?.trim()) throw Error("Give a reason");
      b.cheques = b.cheques.map((x) =>
        x === c
          ? {
              ...c,
              status: op.status,
              resolved: op.date,
              reason: op.note,
              resolvedBy: user,
              document: next === db ? "" : next.docs[0].no,
            }
          : x,
      );
      audit += " · " + c.number + " · " + op.status;
    } else throw Error("Unknown bank action");
  }
  return {
    data: {
      ...next,
      rev: db.rev + 1,
      finance: {
        accounts: [],
        entries: [],
        reviews: {},
        lock: "",
        ...next.finance,
        banking: b,
      },
    },
    audit,
  };
}
