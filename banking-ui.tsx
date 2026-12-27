import React, { useMemo, useState } from "react";
import {
  bankNames,
  liquid,
  parseStatement,
  bankReport,
  cashFlow,
  parseAmount,
} from "./banking";
import { money as M, date } from "./model";
import { Download, ArrowLeftRight, Landmark } from "lucide-react";

export function Banking({ db, apply, Form, Table, csv, flash }) {
  const banks = bankNames(db),
    accounts = liquid(db),
    b = db.finance?.banking || {};
  const [tab, T] = useState("Reconcile"),
    [account, A] = useState("Bank"),
    [range, R] = useState({ from: "", to: "" });
  const [v, V] = useState<any>({}),
    [file, F] = useState<any>(null),
    [name, N] = useState("");
  const today = date(),
    initial = {
      date: today,
      from: "Cash",
      to: account,
      direction: "Received",
      party: "",
      status: "Cleared",
      target: "",
      ...v,
    };
  const report = useMemo(
    () => bankReport(db, account, range.to),
    [db, account, range.to],
  );
  const flow = useMemo(
    () => (tab === "Cash flow" ? cashFlow(db, range.from, range.to) : null),
    [tab, db, range],
  );
  const { statement, ledger, matches, closing, bookOpen, bankOpen } = report;
  const rows = statement.filter((r) => r.left),
    entries = ledger.filter((e) => e.left);
  const row = rows.find((r) => r.id === v.row),
    entry = entries.find((e) => e.id === v.entry);
  const cheques = (b.cheques || []).filter((c) => c.account === account),
    selected = cheques.find((c) => c.id === v.id);
  function reset(keepBalance = false) {
    V(keepBalance && v.balance ? { balance: v.balance } : {});
    F(null);
  }
  async function save(action, fields = {}) {
    try {
      const needsAmount = ["match", "transfer", "cheque"].includes(action);
      if (
        await apply({
          ...initial,
          account,
          action,
          ...(needsAmount ? { amount: parseAmount(initial.amount) } : {}),
          ...fields,
        })
      )
        reset(["match", "undo"].includes(action));
    } catch (e) {
      flash(e);
    }
  }
  function stats(values) {
    return (
      <div className="drawerStats">
        {Object.entries(values).map(([title, value]) => (
          <div key={title}>
            <small>{title}</small>
            <strong>{value as any}</strong>
          </div>
        ))}
      </div>
    );
  }
  function form(fields) {
    return <Form v={initial} set={V} fields={fields} />;
  }
  const amount = ["amount", "Amount ₹", "text", { inputMode: "decimal" }],
    day = ["date", "Date", "date"];
  const adjusted = closing + bankOpen - bookOpen;
  let difference = "—";
  if (v.balance?.trim())
    try {
      difference = M(parseAmount(v.balance) - adjusted);
    } catch {
      difference = "Invalid balance";
    }
  function pick(r, e) {
    V({
      balance: v.balance,
      row: r?.id,
      entry: e?.id,
      amount: r && e ? Math.min(Math.abs(r.left), Math.abs(e.left)) / 100 : "",
    });
  }
  const [stmtQ, setStmtQ] = useState(""),
    [bookQ, setBookQ] = useState("");
  const dateDiff = (a, b) =>
    a && b ? Math.abs(Date.parse(a) - Date.parse(b)) : 0;
  const shownRows = rows.filter((r) =>
    !stmtQ.trim() ||
    [r.date, r.ref, r.detail, String(r.left / 100)]
      .join(" ")
      .toLowerCase()
      .includes(stmtQ.toLowerCase()),
  );
  const candidates = entries
    .filter((e) => !row || Math.sign(e.left) === Math.sign(row.left))
    .filter(
      (e) =>
        !bookQ.trim() ||
        [e.date, e.no, e.detail, String(e.left / 100)]
          .join(" ")
          .toLowerCase()
          .includes(bookQ.toLowerCase()),
    )
    .sort((a, b) => {
      const exactDiff =
        Number(b.left === row?.left) - Number(a.left === row?.left);
      if (exactDiff !== 0) return exactDiff;
      return dateDiff(a.date, row?.date) - dateDiff(b.date, row?.date);
    });
  const fresh = file?.rows.filter((r) => !r.duplicate).length;
  const scoped = ["Reconcile", "Import CSV", "Cheques"].includes(tab);
  return (
    <div className="finance till">
      <div className="tabs">
        {[
          "Reconcile",
          "Import CSV",
          "Cheques",
          "Transfers",
          "Cash flow",
          "Bank accounts",
        ].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => {
              reset();
              T(t);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {scoped && (
        <div className="row controls">
          <Landmark />
          <select
            aria-label="Statement account"
            value={account}
            onChange={(e) => {
              reset();
              A(e.target.value);
            }}
          >
            {banks.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          {tab === "Reconcile" && (
            <label>
              Through{" "}
              <input
                type="date"
                value={range.to}
                onChange={(e) => {
                  reset();
                  R({ ...range, to: e.target.value });
                }}
              />
            </label>
          )}
        </div>
      )}
      {tab === "Bank accounts" && (
        <article>
          <h3>Bank accounts</h3>
          <div className="row">
            <input
              aria-label="Account name"
              placeholder="Account name or nickname"
              value={name}
              onChange={(e) => N(e.target.value)}
            />
            <button
              className="primary"
              onClick={async () => {
                if (await apply({ action: "account", name })) {
                  N("");
                  A(name.trim());
                  T("Reconcile");
                }
              }}
            >
              Add account
            </button>
          </div>
          <p>
            Use Accounts to post opening balances. Choose the account when
            taking a bank payment.
          </p>
          {banks.map((n) => (
            <button
              key={n}
              style={{ marginRight: 8, marginTop: 8 }}
              onClick={() => {
                A(n);
                T("Reconcile");
              }}
            >
              {n} · {M(bankReport(db, n).closing)}
            </button>
          ))}
        </article>
      )}
      {tab === "Reconcile" && (
        <>
          {stats({
            "Book balance": M(closing),
            ["Open statement · " + rows.length]: M(bankOpen),
            ["Open books · " + entries.length]: M(bookOpen),
            "Expected statement": M(adjusted),
          })}
          <article>
            <div className="row">
              {form([["balance", "Statement closing ₹"]])}
              <strong>Difference {difference}</strong>
              <button
                onClick={() =>
                  csv(
                    [
                      ["Account", account, "Through", range.to || "All dates"],
                      [
                        "Books",
                        closing / 100,
                        "Expected",
                        adjusted / 100,
                        "Statement",
                        v.balance,
                      ],
                      ["Source", "Date", "Reference", "Amount", "Open"],
                      ...[...statement, ...ledger].map((r) => [
                        r.no ? "Books" : "Statement",
                        r.date,
                        r.no || r.ref || r.detail,
                        r.amount / 100,
                        r.left / 100,
                      ]),
                      ["Matched reference", "Document", "Amount"],
                      ...matches.map((m) => [m.ref, m.no, m.amount / 100]),
                    ],
                    "Bank-Reconcile-" + account,
                  )
                }
              >
                <Download />
                Export reconciliation
              </button>
            </div>
            <p>
              Select a bank row, then a book entry. Exact remaining amounts and
              nearest dates appear first. Review all open items even when the
              difference is zero.
            </p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))",
                gap: 18,
              }}
            >
              {[
                [shownRows, "Statement", stmtQ, setStmtQ],
                [candidates, "Books", bookQ, setBookQ],
              ].map(([list, title, queryVal, setQuery]: any, i) => (
                <div key={title} style={{ maxHeight: 340, overflow: "auto" }}>
                  <div className="row" style={{ marginBottom: 6 }}>
                    <h3>{title}</h3>
                    <input
                      aria-label={"Search " + title}
                      placeholder={"Search " + title.toLowerCase()}
                      value={queryVal}
                      onChange={(e) => setQuery(e.target.value)}
                      style={{ maxWidth: 180, padding: "5px 9px" }}
                    />
                  </div>
                  <Table
                    heads={["Date", "Reference", "Open"]}
                    rows={list.map((l) => [
                      l.date,
                      (l.id === (i ? entry : row)?.id ? "✓ " : "") +
                        [l.no || l.ref, l.detail].filter(Boolean).join(" · "),
                      M(l.left),
                    ])}
                    click={(j) =>
                      i ? pick(row, list[j]) : pick(list[j], null)
                    }
                  />
                </div>
              ))}
            </div>
            {row && entry && (
              <div className="row">
                {form([amount])}
                <button className="primary" onClick={() => save("match")}>
                  Match {entry.no}
                </button>
              </div>
            )}
          </article>
          <article>
            <h3>Matched entries</h3>
            <Table
              heads={["Date", "Reference", "Books", "Amount", "By", ""]}
              rows={matches.map((m) => [
                m.date,
                m.ref,
                m.no,
                M(m.amount),
                m.user,
                <button
                  onClick={() => {
                    if (confirm("Undo match between " + m.ref + " and " + m.no + "?"))
                      save("undo", { id: m.id });
                  }}
                >
                  Undo
                </button>,
              ])}
            />
          </article>
        </>
      )}
      {tab === "Import CSV" && (
        <>
          <article>
            <h3>Import a statement into {account}</h3>
            <p>
              Use DD/MM/YYYY or YYYY-MM-DD. Credits increase the bank balance.
              Keep your original file for audit.
            </p>
            <div className="row">
              <input
                key={account}
                type="file"
                accept=".csv"
                onChange={async (e) => {
                  const f = e.target.files[0];
                  e.target.value = "";
                  F(null);
                  if (!f) return;
                  try {
                    if (f.size > 5000000)
                      throw Error("Choose a CSV up to 5 MB");
                    const raw = await f.text();
                    F({
                      account,
                      raw,
                      name: f.name,
                      rows: parseStatement(
                        raw,
                        (b.rows || []).filter((r) => r.account === account),
                      ),
                    });
                  } catch (e) {
                    flash(e);
                  }
                }}
              />
              <button
                onClick={() =>
                  csv([["Date", "Description", "Reference", "Debit", "Credit"]])
                }
              >
                <Download />
                CSV template
              </button>
            </div>
            {file?.account === account && (
              <>
                <h3>
                  {file.name} · {file.rows.length - fresh} already imported
                </h3>
                <button
                  className="primary"
                  disabled={!fresh}
                  onClick={() =>
                    save("import", { raw: file.raw, file: file.name })
                  }
                >
                  Import {fresh} rows
                </button>
                <p>
                  Preview of first 100 rows. Repeated lines within a file are
                  retained. Importing leaves books unchanged.
                </p>
                <Table
                  heads={[
                    "Date",
                    "Description",
                    "Reference",
                    "Amount",
                    "Review",
                  ]}
                  rows={file.rows
                    .slice(0, 100)
                    .map((r) => [
                      r.date,
                      r.detail,
                      r.ref,
                      M(r.amount),
                      r.duplicate ? "Skip" : r.repeated ? "Repeated" : "New",
                    ])}
                />
              </>
            )}
          </article>
          <article>
            <h3>Import history</h3>
            <Table
              heads={["Imported", "Source", "Rows", "By", ""]}
              rows={(b.imports || [])
                .filter((r) => r.account === account)
                .map((r) => [
                  new Date(r.now).toLocaleString(),
                  r.name,
                  r.count,
                  r.user,
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          `Remove import '${r.name}' (${r.count} rows)? Only works if no rows are matched.`,
                        )
                      )
                        save("removeImport", { batch: r.batch });
                    }}
                  >
                    Undo import
                  </button>,
                ])}
            />
          </article>
        </>
      )}
      {tab === "Transfers" && (
        <>
          <article>
            <h3>Record an internal transfer</h3>
            <p>
              Records a journal only. No money moves through a bank network.
            </p>
            {form([
              day,
              ["from", "From", accounts],
              ["to", "To", accounts],
              amount,
              ["note", "Reference"],
            ])}
            <button
              className="primary"
              disabled={initial.from === initial.to}
              onClick={() => save("transfer")}
            >
              <ArrowLeftRight />
              Record transfer
            </button>
          </article>
          <article>
            <Table
              heads={["Date", "Journal", "From", "To", "Amount", "Reference", "Status"]}
              rows={(db.finance?.entries || [])
                .filter(
                  (j) =>
                    j.note?.startsWith("Transfer · ") && j.lines.length === 2,
                )
                .map((j) => {
                  const reversed = (db.finance?.entries || []).some(
                    (e) => e.reverses === j.no,
                  );
                  return [
                    j.date,
                    j.no,
                    j.lines.find((l) => l.amount < 0).account,
                    j.lines.find((l) => l.amount > 0).account,
                    M(Math.abs(j.lines[0].amount)),
                    j.note,
                    reversed ? "Reversed" : "Active",
                  ];
                })}
            />
          </article>
        </>
      )}
      {tab === "Cheques" && (
        <>
          <article>
            {selected ? (
              <>
                <h3>
                  {selected.direction} · {selected.number} ·{" "}
                  {M(selected.amount)}
                </h3>
                {form([
                  day,
                  ["status", "Outcome", ["Cleared", "Bounced", "Cancelled"]],
                  initial.status === "Cleared"
                    ? [
                        "target",
                        "Allocate",
                        [
                          ["", "Oldest first"],
                          ["advance", "Advance"],
                        ],
                      ]
                    : ["note", "Reason"],
                ])}
                <button
                  className="primary"
                  onClick={() => {
                    if (
                      confirm(
                        `Mark cheque ${selected.number} (${M(selected.amount)}) as ${initial.status}?`,
                      )
                    )
                      save("resolve");
                  }}
                >
                  Confirm outcome
                </button>
                <button onClick={() => reset()}>Back</button>
              </>
            ) : (
              <>
                <h3>Register a cheque</h3>
                <p>Only cleared cheques post a receipt or supplier payment.</p>
                {form([
                  ["direction", "Direction", ["Received", "Issued"]],
                  ["number", "Cheque number"],
                  [
                    "party",
                    "Party",
                    [
                      ["", "Choose party"],
                      ...db.parties
                        .filter((p) =>
                          initial.direction === "Issued"
                            ? p.type !== "Customer"
                            : p.type !== "Supplier",
                        )
                        .map((p) => [p.id, p.name]),
                    ],
                  ],
                  day,
                  amount,
                  ["note", "Memo"],
                ])}
                <button className="primary" onClick={() => save("cheque")}>
                  Register cheque
                </button>
              </>
            )}
          </article>
          <article>
            <Table
              heads={[
                "Date",
                "Number",
                "Direction",
                "Party",
                "Amount",
                "Status",
                "Details",
                "",
              ]}
              rows={cheques.map((c) => [
                c.date,
                c.number,
                c.direction,
                db.parties.find((p) => p.id === c.party)?.name,
                M(c.amount),
                c.status,
                [c.note, c.resolved, c.document || c.reason]
                  .filter(Boolean)
                  .join(" · "),
                c.status === "Pending" && (
                  <button onClick={() => V({ id: c.id })}>Resolve</button>
                ),
              ])}
            />
          </article>
        </>
      )}
      {flow && (
        <article>
          <h3>Consolidated cash flow</h3>
          <p>
            Cash, UPI, cards and all bank accounts. Internal movements net to
            zero.
          </p>
          <Form
            v={range}
            set={R}
            fields={[
              ["from", "From", "date"],
              ["to", "Through", "date"],
            ]}
          />
          {range.to && range.from > range.to ? (
            <p>Check the date range.</p>
          ) : (
            <>
              {stats({
                Opening: M(flow.opening),
                Inflow: M(flow.inflow),
                Outflow: M(flow.outflow),
                Closing: M(flow.closing),
              })}
              <button
                onClick={() =>
                  csv([
                    ["Opening", flow.opening / 100],
                    ["Date", "Number", "Type", "Detail", "Net ₹"],
                    ...flow.rows.map((l) => [
                      l.date,
                      l.no,
                      l.kind,
                      l.detail,
                      l.amount / 100,
                    ]),
                    ["Closing", flow.closing / 100],
                  ])
                }
              >
                <Download />
                Export cash flow
              </button>
              <Table
                heads={["Date", "Number", "Type", "Detail", "Net"]}
                rows={flow.rows.map((l) => [
                  l.date,
                  l.no,
                  l.kind,
                  l.detail,
                  M(l.amount),
                ])}
              />
            </>
          )}
        </article>
      )}
    </div>
  );
}
