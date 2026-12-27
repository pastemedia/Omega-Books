import { liquid } from "./banking";
import { Portal } from "./gst-ui";
import React, { useState, useMemo } from "react";
import {
  Download,
  LockKeyhole,
  Plus,
  ArrowLeftRight,
  ChevronRight,
} from "lucide-react";
import { books, groups, gstWorking, taxKeys } from "./finance";
import { date, balances, sum, money } from "./model";
import "./accounts.css";
const fmt = (n) =>
  (n < 0 ? "−" : "") +
  "₹" +
  (Math.abs(n) / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const side = (n) => fmt(Math.abs(n)) + (n < 0 ? " Cr" : n > 0 ? " Dr" : "");
const line = () => ({ account: "", dr: "", cr: "" });
const value = (s) => {
  const clean = String(s ?? "")
    .trim()
    .replaceAll(",", "")
    .replace(/^₹\s*/, "");
  if (clean === "") return 0;
  const normalized = clean.startsWith(".") ? "0" + clean : clean;
  return /^\d+(\.\d{1,2})?$/.test(normalized)
    ? Math.round(Number(normalized) * 100)
    : NaN;
};
function period(day) {
  const yr = Number(day.slice(0, 4)) - (day.slice(5, 7) < "04" ? 1 : 0);
  return { from: yr + "-04-01", to: day };
}
const buttons = [
  "Trial balance",
  "Chart of accounts",
  "General ledger",
  "Journals",
  "Profit & loss",
  "Balance sheet",
  "Cash movement",
  "Ageing",
  "Checks",
];
const gstButtons = [
  "Sales & purchases",
  "GSTR-1",
  "JSON exports",
  "NIC Direct",
  "GSTR-3B",
  "Tax reconciliation",
  "HSN / SAC",
  "Purchase review",
  "Register",
  "Checks",
];
export function Accounts({
  nic,
  Form,
  db,
  gst,
  owner,
  apply,
  preview,
  Table,
  csv,
  flash,
}: any) {
  const today = date();
  const [range, setRange] = useState(period(today)),
    [view, tab] = useState(gst ? gstButtons[0] : buttons[0]),
    [account, select] = useState("Cash"),
    [editing, edit] = useState<any>(null),
    [query, Q] = useState(""),
    [showZero, setShowZero] = useState(false),
    [ageSide, setAgeSide] = useState("All");
  const { from, to } = range;
  const f = db.finance || {};
  const data = useMemo(() => books(db, from, to), [db, from, to]);
  const tax = useMemo(
    () => (gst ? gstWorking(db, from, to) : null),
    [gst, db, from, to],
  );
  const accounts = [...data.rows.keys()];
  const invalid = from && to && from > to;
  const issues = gst
    ? [
        ...tax.issues,
        ...taxKeys.flatMap((key, i) => {
          const name = key.toUpperCase(),
            output = data.rows.get("Output " + name),
            input = data.rows.get("Input " + name);
          return output.cr - output.dr !== tax.amounts.out[i] ||
            input.dr - input.cr !== tax.amounts.input[i]
            ? [[name, to || "", "Review tax ledger versus register"]]
            : [];
        }),
      ]
    : data.issues;
  function jump(v) {
    tab(v);
    Q("");
  }
  function ledger(name) {
    select(name);
    jump("General ledger");
  }
  function open(d) {
    if (d.id) {
      const doc = db.docs.find((v) => v.id === d.id);
      if (doc) preview(doc);
    } else {
      jump("Journals");
      Q(d.no);
    }
  }
  const field = (key, label, type = "text", req = false) => (
    <label>
      {label}
      {req ? " *" : ""}
      <input
        type={type}
        required={req}
        value={editing[key] || ""}
        onChange={(e) => edit({ ...editing, [key]: e.target.value })}
      />
    </label>
  );
  const picker = (key, label, options) => (
    <label>
      {label}
      <select
        aria-label={label}
        value={editing[key]}
        onChange={(e) => edit({ ...editing, [key]: e.target.value })}
      >
        {options.map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
    </label>
  );
  function exportTable(heads, rows, indices, action = null) {
    const payable = (v, j) => typeof v === "number" && indices.includes(j);
    return (
      <>
        <div className="row reporthead">
          <h3>{view}</h3>
          <button
            onClick={() =>
              csv(
                [
                  ["Company", db.settings.name],
                  ["Report", view, view === "General ledger" ? account : ""],
                  ["From", from || "Inception", "To", to || "All dates"],
                  ...(view === "General ledger" && query
                    ? [["Filter", query]]
                    : []),
                  heads,
                  ...rows.map((row) =>
                    row.map((v, j) => (payable(v, j) ? v / 100 : v)),
                  ),
                ],
                (gst ? "GST-" : "Accounts-") + view,
              )
            }
          >
            <Download />
            Export CSV
          </button>
        </div>
        <Table
          heads={heads}
          rows={rows.map((row) =>
            row.map((v, j) => (payable(v, j) ? fmt(v) : v)),
          )}
          click={action}
        />
      </>
    );
  }
  function editor() {
    const e = editing,
      k = e.type;
    const lines = e.lines || [];
    const dr = sum(lines, (l) => value(l.dr)),
      cr = sum(lines, (l) => value(l.cr));
    function update(j, key, val) {
      edit({
        ...e,
        lines: lines.map((l, i) =>
          i === j
            ? {
                ...l,
                [key]: val,
                ...(key === "dr" && val ? { cr: "" } : {}),
                ...(key === "cr" && val ? { dr: "" } : {}),
              }
            : l,
        ),
      });
    }
    async function submit(ev) {
      ev.preventDefault();
      const op = { ...e };
      if (k === "journal") {
        const badIdx = lines.findIndex(
          (l) => !l.account || !!value(l.dr) === !!value(l.cr),
        );
        if (badIdx >= 0)
          return flash(
            `Row ${badIdx + 1}: Choose an account and enter either debit or credit`,
            true,
          );
        if (!Number.isFinite(dr + cr) || dr !== cr)
          return flash(
            "Enter either debit or credit for each line and balance both totals",
            true,
          );
        op.lines = lines.map((l) => ({
          account: l.account,
          amount: value(l.dr) - value(l.cr),
        }));
      }
      if (k === "lock") {
        const reopening = f.lock && (!e.date || e.date < f.lock);
        if (reopening && !String(e.reason || "").trim())
          return flash("Enter a reason for reopening or moving the closing date back", true);
        if (
          !confirm(
            e.date
              ? "Close postings through " + e.date + "?"
              : "Reopen the books for posting? Filed GST periods may be affected.",
          )
        )
          return;
      }
      if (await apply(op)) {
        edit(null);
        if (k === "journal" || k === "reverse") {
          jump("Journals");
          if ((from && e.date < from) || (to && e.date > to))
            flash(
              "Posted outside the current date filter. Click 'All dates' to view it.",
            );
        }
      }
    }
    return (
      <article className="journalEditor">
        <form onSubmit={submit}>
          <div className="row">
            <h3>
              {
                {
                  journal: "New journal",
                  account: "New account",
                  renameAccount: "Rename " + e.from,
                  lock: "Period close",
                  reverse: "Reverse " + e.no,
                  review: "Purchase review · " + e.no,
                }[k]
              }
            </h3>
            <button type="button" onClick={() => edit(null)}>
              Cancel
            </button>
          </div>
          {k === "account" ? (
            <div className="form">
              {field("name", "Account name", "text", true)}
              {picker("group", "Group", groups)}
            </div>
          ) : k === "renameAccount" ? (
            <div className="form">
              {field("name", "New account name", "text", true)}
            </div>
          ) : k === "lock" ? (
            <>
              <p>
                Blocks new dated documents, journals and purchase reviews
                through this date. Kitchen tickets and drafts stay available.
                Clear the date to reopen.
              </p>
              <div className="form">
                {field("date", "Closed through", "date")}
                {f.lock && (!e.date || e.date < f.lock) &&
                  field("reason", "Reason for reopening / moving back", "text", true)}
              </div>
            </>
          ) : k === "review" ? (
            <>
              <p>
                Compare the supplier invoice against your external statement.
                Matching does not establish eligibility for credit.
              </p>
              <div className="form">
                {picker("status", "Review", ["Pending", "Matched", "Excluded"])}
                {field("reference", "Evidence or reason")}
              </div>
            </>
          ) : (
            <>
              <div className="form">
                {field("date", "Posting date", "date")}
                {field("note", "Narration / reference")}
              </div>
              {k === "journal" && (
                <>
                  {lines.map((l, i) => (
                    <div className="entryRow" key={i}>
                      <label>
                        Account
                        <select
                          required
                          value={l.account}
                          onChange={(ev) =>
                            update(i, "account", ev.target.value)
                          }
                        >
                          <option value="">Choose account</option>
                          {groups.map((g) => (
                            <optgroup key={g} label={g}>
                              {accounts
                                .filter((a) => data.rows.get(a).group === g)
                                .map((a) => (
                                  <option key={a}>{a}</option>
                                ))}
                            </optgroup>
                          ))}
                        </select>
                      </label>
                      {["dr", "cr"].map((key) => (
                        <label key={key}>
                          {key === "dr" ? "Debit ₹" : "Credit ₹"}
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={l[key]}
                            onChange={(ev) => update(i, key, ev.target.value)}
                          />
                        </label>
                      ))}
                      <button
                        type="button"
                        title="Remove line"
                        disabled={lines.length === 2}
                        onClick={() =>
                          edit({ ...e, lines: lines.filter((_, j) => j !== i) })
                        }
                      >
                        −
                      </button>
                    </div>
                  ))}
                  <div className="tabs">
                    <button
                      type="button"
                      onClick={() => edit({ ...e, lines: [...lines, line()] })}
                    >
                      + Add line
                    </button>
                    <b>
                      Debit {fmt(dr)} · Credit {fmt(cr)} · Difference{" "}
                      {fmt(dr - cr)}
                    </b>
                  </div>
                  <p>
                    Enter verified openings against capital or reserves.
                    Journals affect financial statements only. Use billing for
                    stock quantities, GST registers and party settlements.
                  </p>
                </>
              )}
            </>
          )}
          <button id="submit" className="primary">
            {k === "journal"
              ? "Post journal"
              : k === "reverse"
                ? "Post reversal"
                : "Save"}
          </button>
        </form>
      </article>
    );
  }
  function financial() {
    const {
      trial,
      rows,
      ledger: entries,
      prior,
      profit,
      assets,
      liabilities,
      equity,
    } = data;
    const filter = (s) => s.toLowerCase().includes(query.toLowerCase());
    const search = (
      <input
        id="search"
        placeholder="Find reference or narration"
        value={query}
        onChange={(e) => Q(e.target.value)}
      />
    );
    if (view === "Trial balance") {
      const list = trial.filter(
        (r) =>
          (showZero || r.opening || r.dr || r.cr || r.closing) &&
          filter(r.account + " " + r.group),
      );
      return (
        <>
          <div className="row controls">
            {search}
            <label className="row" style={{ gap: 6, width: "auto" }}>
              <input
                type="checkbox"
                checked={showZero}
                onChange={(e) => setShowZero(e.target.checked)}
              />
              Show zero balances
            </label>
          </div>
          <p>
            Select an account to open its ledger. Opening and closing balances
            are positive for debits and negative for credits.
          </p>
          {exportTable(
            ["Account", "Group", "Opening", "Debit", "Credit", "Closing"],
            list.map((r) => [
              r.account,
              r.group,
              r.opening,
              r.dr,
              r.cr,
              r.closing,
            ]),
            [2, 3, 4, 5],
            (i) => ledger(list[i].account),
          )}
        </>
      );
    }
    if (view === "General ledger") {
      let balance = rows.get(account).opening;
      const all = entries
        .filter((l) => l.account === account)
        .map((l) => ({ ...l, balance: (balance += l.amount) }))
        .filter((l) => filter(l.no + " " + l.detail));
      return (
        <>
          <div className="tabs">
            <select
              aria-label="Ledger account"
              value={account}
              onChange={(e) => select(e.target.value)}
            >
              {accounts.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
            {search}
          </div>
          <p>
            Opening {side(rows.get(account).opening)} · Closing {side(balance)}{" "}
            · Running balances include filtered entries.
          </p>
          {exportTable(
            [
              "Date",
              "Voucher",
              "Type",
              "Particulars",
              "Debit",
              "Credit",
              "Balance",
            ],
            all.map((l) => [
              l.date,
              l.no,
              l.kind,
              l.detail,
              l.amount > 0 ? l.amount : "",
              l.amount < 0 ? -l.amount : "",
              l.balance,
            ]),
            [4, 5, 6],
            (i) => open(all[i]),
          )}
        </>
      );
    }
    if (view === "Chart of accounts") {
      const customNames = new Set((f.accounts || []).map((a) => a.name));
      const allAccs = [...data.rows.values()].filter((r) =>
        filter(r.account + " " + r.group),
      );
      return (
        <>
          {search}
          {exportTable(
            ["Account", "Group", "Type", "Closing", ""],
            allAccs.map((r) => {
              const isCustom = customNames.has(r.account);
              return [
                r.account,
                r.group,
                isCustom ? "Custom" : "Built-in",
                r.closing,
                owner && isCustom ? (
                  <span className="tabs" style={{ margin: 0 }}>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        edit({ type: "renameAccount", from: r.account, name: r.account });
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        if (confirm(`Delete unused custom account '${r.account}'?`))
                          apply({ type: "deleteAccount", name: r.account });
                      }}
                    >
                      Delete
                    </button>
                  </span>
                ) : (
                  ""
                ),
              ];
            }),
            [3],
            (i) => ledger(allAccs[i].account),
          )}
        </>
      );
    }
    if (view === "Journals") {
      const list = [...(f.entries || [])]
        .reverse()
        .filter(
          (j) =>
            (!from || j.date >= from) &&
            (!to || j.date <= to) &&
            filter(j.no + " " + j.note),
        );
      return (
        <>
          {search}
          {exportTable(
            [
              "Date",
              "Voucher",
              "Narration",
              "Account",
              "Debit",
              "Credit",
              "User",
              ...(owner ? ["Action"] : []),
            ],
            list.flatMap((j) => {
              const canRev =
                owner &&
                !j.reverses &&
                !f.entries.some((e) => e.reverses === j.no);
              return j.lines.map((l, idx) => [
                j.date,
                j.no,
                j.note,
                l.account,
                l.amount > 0 ? l.amount : "",
                l.amount < 0 ? -l.amount : "",
                j.user,
                ...(owner
                  ? [
                      idx === 0 && canRev ? (
                        <button
                          key={j.no}
                          aria-label={"Reverse " + j.no}
                          onClick={() => {
                            edit({
                              type: "reverse",
                              no: j.no,
                              date: today,
                              note: "Reversal of " + j.no,
                            });
                            document
                              .querySelector(".journalEditor, main")
                              ?.scrollTo?.({ top: 0, behavior: "smooth" });
                          }}
                        >
                          <ArrowLeftRight size={14} /> Reverse
                        </button>
                      ) : (
                        ""
                      ),
                    ]
                  : []),
              ]);
            }),
            [4, 5],
          )}
        </>
      );
    }
    if (view === "Profit & loss") {
      const list = trial.filter(
        (r) => ["Income", "Expenses"].includes(r.group) && (r.dr || r.cr),
      );
      return exportTable(
        ["Group", "Account", "Period amount"],
        [
          ...list.map((r) => [
            r.group,
            r.account,
            (r.dr - r.cr) * (r.group === "Income" ? -1 : 1),
          ]),
          ["Total", "Income", data.income],
          ["Total", "Expenses", data.expenses],
          ["Result", "Net profit / loss", profit],
        ],
        [2],
      );
    }
    if (view === "Balance sheet")
      return (
        <>
          <p>
            As of {to || "latest posting"}. Prior earnings cover activity before
            the selected start date.
          </p>
          {exportTable(
            ["Group", "Account", "Balance"],
            [
              ...trial
                .filter(
                  (r) => groups.slice(0, 3).includes(r.group) && r.closing,
                )
                .map((r) => [
                  r.group,
                  r.account,
                  r.closing * (r.group === "Assets" ? 1 : -1),
                ]),
              ["Equity", "Prior earnings", prior],
              ["Equity", "Period result", profit],
              ["Total", "Assets", assets],
              ["Total", "Liabilities", liabilities],
              ["Total", "Equity including earnings", equity],
              [
                "Check",
                "Assets less liabilities and equity",
                assets - liabilities - equity,
              ],
            ],
            [2],
          )}
        </>
      );
    if (view === "Cash movement") {
      const list = liquid(db).map((n) => rows.get(n));
      return (
        <>
          <p>
            Cash and clearing accounts include internal transfers. Select a
            method to inspect its ledger.
          </p>
          {exportTable(
            ["Account", "Opening", "In", "Out", "Net", "Closing"],
            list.map((r) => [
              r.account,
              r.opening,
              r.dr,
              r.cr,
              r.dr - r.cr,
              r.closing,
            ]),
            [1, 2, 3, 4, 5],
            (i) => ledger(list[i].account),
          )}
        </>
      );
    }
    if (view === "Ageing") {
      const end = to || today,
        docs = db.docs.filter((d) => d.date <= end),
        due = balances(docs);
      const list = docs
        .filter(
          (d) =>
            due.get(d.id) > 0 &&
            (ageSide === "All" ||
              (ageSide === "Receivables"
                ? d.kind === "Sale"
                : d.kind === "Purchase")) &&
            filter((d.person?.name || "") + " " + d.no),
        )
        .sort((a, b) => a.date.localeCompare(b.date));
      const buckets = { "0–30": 0, "31–60": 0, "61–90": 0, "91+": 0 };
      for (const d of list) {
        const days = (Date.parse(end) - Date.parse(d.date)) / 86400000;
        const b =
          days <= 30
            ? "0–30"
            : days <= 60
              ? "31–60"
              : days <= 90
                ? "61–90"
                : "91+";
        buckets[b] += due.get(d.id);
      }
      return (
        <>
          <div className="row controls">
            <div className="tabs" style={{ margin: 0 }}>
              {["All", "Receivables", "Payables"].map((s) => (
                <button
                  key={s}
                  className={ageSide === s ? "active" : ""}
                  onClick={() => setAgeSide(s)}
                >
                  {s}
                </button>
              ))}
            </div>
            {search}
          </div>
          <div className="drawerStats">
            {Object.entries(buckets).map(([b, amt]) => (
              <div key={b}>
                <small>{b} days</small>
                <strong>{fmt(amt)}</strong>
              </div>
            ))}
          </div>
          <p>
            Invoice age at {end}, measured from issue date across open invoices.
            Unallocated advances and standalone returns are separate.
          </p>
          {exportTable(
            ["Party", "Type", "Invoice", "Issued", "Days", "Bucket", "Open"],
            list.map((d) => {
              const days = (Date.parse(end) - Date.parse(d.date)) / 86400000;
              return [
                d.person?.name,
                d.kind,
                d.no,
                d.date,
                days,
                days <= 30
                  ? "0–30"
                  : days <= 60
                    ? "31–60"
                    : days <= 90
                      ? "61–90"
                      : "91+",
                due.get(d.id),
              ];
            }),
            [6],
            (i) => preview(list[i]),
          )}
        </>
      );
    }
    return (
      <>
        <p>
          {data.gap === null
            ? "Current stock comparison requires all inventory transactions through the latest date."
            : "Inventory ledger " +
              fmt(rows.get("Inventory").closing) +
              " · Current stock " +
              fmt(data.stock) +
              " · Unreconciled " +
              fmt(data.gap)}
        </p>
        {exportTable(["Reference", "Review item"], issues, [])}
      </>
    );
  }
  function taxation() {
    const { docs, summary, checks, hsn, amounts } = tax;
    if (view === "JSON exports" || view === "NIC Direct")
      return (
        <Portal
          key={view}
          direct={view === "NIC Direct"}
          nic={view === "NIC Direct" ? nic : null}
          db={db}
          Form={Form}
          Table={Table}
          apply={apply}
          owner={owner}
          csv={csv}
        />
      );
    if (view === "GSTR-1")
      return (
        <>
          <p>
            <button onClick={() => jump("JSON exports")}>
              GSTR-1 JSON · E-way bill · E-invoice
            </button>
            Outward invoice working paper by recorded rate. Returns are
            negative. Verify place of supply, GSTIN, special categories and
            original references. Select a row to inspect the source.
          </p>
          {exportTable(
            [
              "Date",
              "Document",
              "Type",
              "Original",
              "Segment",
              "GSTIN",
              "Place",
              "Scope",
              "Rate %",
              "Net",
              "CGST",
              "SGST",
              "IGST",
              "Gross",
            ],
            tax.outward,
            [9, 10, 11, 12, 13],
            (i) => preview(docs.find((d) => d.no === tax.outward[i][1])),
          )}
        </>
      );
    if (view === "GSTR-3B")
      return (
        <>
          <p>
            Supply summary for preparation only. Review tax-free and mixed
            supplies separately. Matched purchases are not an ITC claim. No
            reverse charge, cess, credit utilisation or liability calculation.
          </p>
          {exportTable(
            ["Book category", "Net", "CGST", "SGST", "IGST", "GST", "Gross"],
            tax.supplies,
            [1, 2, 3, 4, 5, 6],
          )}
        </>
      );
    if (view === "Sales & purchases")
      return (
        <>
          <p>
            Returns reduce totals. B2B and B2C group sales by the presence of a
            customer GSTIN. Confirm actual registration and classification
            before filing.
          </p>
          {exportTable(
            [
              "Side",
              "Segment",
              "Supply",
              "Type",
              "Count",
              "Net",
              "CGST",
              "SGST",
              "IGST",
              "Gross",
            ],
            summary,
            [5, 6, 7, 8, 9],
          )}
        </>
      );
    if (view === "Tax reconciliation")
      return (
        <>
          <p>
            Book movements compared with invoice taxes, including returns.
            Differences include manual tax journals. Matched input is a review
            subtotal only.
          </p>
          {exportTable(
            [
              "Tax",
              "Output",
              "Output ledger",
              "Difference",
              "Input",
              "Input ledger",
              "Difference",
              "Matched input",
            ],
            taxKeys.map((k, i) => {
              const n = k.toUpperCase(),
                o = data.rows.get("Output " + n),
                a = data.rows.get("Input " + n);
              return [
                n,
                amounts.out[i],
                o.cr - o.dr,
                o.cr - o.dr - amounts.out[i],
                amounts.input[i],
                a.dr - a.cr,
                a.dr - a.cr - amounts.input[i],
                amounts.matched[i],
              ];
            }),
            [1, 2, 3, 4, 5, 6, 7],
          )}
        </>
      );
    if (view === "HSN / SAC")
      return exportTable(
        ["Side", "HSN / SAC", "Unit", "Rate %", "Quantity", "Net", "GST"],
        hsn,
        [5, 6],
      );
    if (view === "Purchase review")
      return (
        <>
          <p>
            {owner
              ? "Select a row to record your comparison with GSTR-2B."
              : "Only owners can record review decisions."}{" "}
            No portal connection.
          </p>
          {exportTable(
            [
              "Date",
              "Document",
              "Supplier",
              "GSTIN",
              "GST",
              "Review",
              "Reference",
              "Reviewer",
              "Supplier ref",
            ],
            checks.map(({ d, review }) => [
              d.date,
              d.no,
              d.person?.name,
              d.person?.gst,
              d.tax * (d.kind === "Purchase" ? 1 : -1),
              review.status,
              review.reference,
              review.user,
              d.vendorRef,
            ]),
            [4],
            owner
              ? (i) => {
                  const { d, review } = checks[i];
                  edit({ type: "review", no: d.no, id: d.id, ...review });
                }
              : null,
          )}
        </>
      );
    if (view === "Register")
      return exportTable(
        [
          "Date",
          "Document",
          "Type",
          "Party",
          "GSTIN",
          "Net",
          "CGST",
          "SGST",
          "IGST",
          "Gross",
          "Place of supply",
          "Supplier ref",
          "Original",
        ],
        docs.map((d) => [
          d.date,
          d.no,
          d.kind,
          d.person?.name,
          d.person?.gst,
          ...["net", ...taxKeys, "total"].map(
            (k) => d[k] * (d.kind.endsWith("return") ? -1 : 1),
          ),
          d.place,
          d.vendorRef,
          d.sourceNo,
        ]),
        [5, 6, 7, 8, 9],
        (i) => preview(docs[i]),
      );
    return exportTable(["Reference", "Date", "Review item"], issues, []);
  }
  const stats = gst
    ? [
        ["Output tax", sum(tax.amounts.out, (n) => n)],
        ["Input tax recorded", sum(tax.amounts.input, (n) => n)],
        ["Matched input", sum(tax.amounts.matched, (n) => n)],
      ]
    : [
        ["Period debits", data.dr],
        ["Period credits", data.cr],
        ["Net profit / loss", data.profit],
      ];
  return (
    <div className="finance">
      <div className="row controls">
        <div className="tabs">
          <button onClick={() => setRange(period(today))}>This FY</button>
          <button
            onClick={() =>
              setRange({ from: today.slice(0, 8) + "01", to: today })
            }
          >
            This month
          </button>
          <button onClick={() => setRange({ from: "", to: "" })}>
            All dates
          </button>
          {["from", "to"].map((key) => (
            <label key={key}>
              {key === "from" ? "From" : "To"}
              <input
                type="date"
                value={range[key]}
                onChange={(e) => setRange({ ...range, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        {owner && !gst && (
          <div className="tabs">
            <button onClick={() => edit({ type: "lock", date: f.lock || "" })}>
              <LockKeyhole />
              {f.lock ? "Locked through " + f.lock : "Close period"}
            </button>
            <button onClick={() => edit({ type: "account", group: "Assets" })}>
              New account
            </button>
            <button
              id="newJournal"
              className="primary"
              onClick={() =>
                edit({ type: "journal", date: today, lines: [line(), line()] })
              }
            >
              <Plus />
              New journal
            </button>
          </div>
        )}
      </div>
      {editing && editor()}
      {invalid ? (
        <p>Choose an end date on or after the start date.</p>
      ) : (
        <>
          <div className="stats">
            {stats.map(([label, n], i) => (
              <button
                key={label}
                onClick={() =>
                  jump(
                    gst
                      ? "Tax reconciliation"
                      : i === 2
                        ? "Profit & loss"
                        : "Trial balance",
                  )
                }
              >
                <small>{label}</small>
                <strong>{money(+n)}</strong>
              </button>
            ))}
            <button onClick={() => jump("Checks")}>
              <small>Review items</small>
              <strong>
                {issues.length} <ChevronRight />
              </strong>
            </button>
          </div>
          <article>
            <div className="row">
              <b>{db.settings.name}</b>
              <small>
                {gst
                  ? "GST preparation only · No return filed"
                  : data.dr === data.cr &&
                      data.assets === data.equity + data.liabilities
                    ? "Draft · Debits and credits balance"
                    : "Out of balance"}
              </small>
            </div>
            <div className="tabs">
              {(gst ? gstButtons : buttons).map((b) => (
                <button
                  key={b}
                  className={view === b ? "active" : ""}
                  onClick={() => jump(b)}
                >
                  {b}
                </button>
              ))}
            </div>
            {gst ? taxation() : financial()}
          </article>
          <p>
            {gst
              ? "Review source invoices, exemptions, place of supply and credit eligibility before using these figures."
              : "Management statements from recorded documents and journals. Enter verified opening balances before relying on results."}
          </p>
        </>
      )}
    </div>
  );
}
