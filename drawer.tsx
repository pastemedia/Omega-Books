import { createPortal } from "react-dom";
import React, { useState } from "react";
import { activeShift, reconcile, money as M, paise } from "./model";
import {
  Download,
  Printer,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Lock,
} from "lucide-react";
const stamp = (t) =>
  new Date(t).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export function Drawer({ db, user, owner, apply, Table, csv, back }) {
  const active = activeShift(db);
  const [pick, P] = useState(0),
    [action, A] = useState("close"),
    [amount, V] = useState(""),
    [note, N] = useState("");
  const history = (db.shifts || []).filter(
    (s) => s.closed && (owner || s.user === user),
  );
  const shift = history.find((s) => s.no === pick) || active;
  const report = shift && reconcile(db, shift);
  const type = active ? action : "open";
  const own = active?.user === user;
  const label = {
    open: "Opening float",
    close: "Counted cash",
    in: "Cash added",
    out: "Cash removed",
  }[type];
  const reset = () => {
    V("");
    N("");
  };
  const select = (n) => {
    P(n);
    reset();
    A("close");
  };
  const fields = ["Reference", "Type", "Cash ₹", "UPI ₹", "Card ₹", "Bank ₹"];
  const rows =
    report?.docs.map((d) => [
      d.no,
      d.kind,
      ...Object.values(tenderTotals([d])).map((v) => M(Number(v))),
    ]) || [];
  const rawRows =
    report?.docs.map((d) => [
      d.no,
      d.kind,
      ...Object.values(tenderTotals([d])).map((v) => Number(v) / 100),
    ]) || [];
  const moves =
    shift?.moves.map((m) => [stamp(m.time), m.note, m.amount / 100]) || [];
  const summary = shift
    ? [
        ["Shift", shift.no],
        ["Cashier", shift.user],
        ["Opened", stamp(shift.opened)],
        ["Closed", shift.closed ? stamp(shift.closed) : "Open"],
        ["Closed by", shift.closedBy],
        ["Closing note", shift.note],
        ["Opening ₹", shift.opening / 100],
        ["Net sales ₹", report.sales / 100],
        ...Object.entries(report.tenders).map(([k, v]) => [
          "Net " + k + " ₹",
          Number(v) / 100,
        ]),
        ["Cash movements ₹", report.movement / 100],
        ["Expected ₹", report.expected / 100],
        ["Counted ₹", shift.closed ? shift.counted / 100 : ""],
        ["Variance ₹", shift.closed ? report.variance / 100 : ""],
      ]
    : [];
  return (
    <div className="finance till">
      {shift &&
        createPortal(
          <div className="shiftPrint">
            <h1>{db.settings.name}</h1>
            <h2>
              Drawer · {shift.closed ? "Closing report" : "Interim report"}
            </h2>
            <table>
              <tbody>
                {summary.map(([k, v]) => (
                  <tr key={k}>
                    <td>{k}</td>
                    <td>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {moves.length > 0 && (
              <>
                <h3>Cash in / out</h3>
                <Table heads={["Time", "Reason", "Movement ₹"]} rows={moves} />
              </>
            )}
            <h3>Payment breakdown</h3>
            <Table heads={fields} rows={rawRows} />
            <p>
              Cashier _____________________　 Verified by _____________________
            </p>
          </div>,
          document.body,
        )}
      <div className="row controls">
        <div className="tabs" style={{ margin: 0 }}>
          {shift && (
            <button onClick={() => window.print()}>
              <Printer /> Print shift
            </button>
          )}
          <select
            aria-label="Shift history"
            value={pick}
            onChange={(e) => select(+e.target.value)}
          >
            <option value={0}>{active ? "Current shift" : "New shift"}</option>
            {history.map((s) => (
              <option key={s.no} value={s.no}>
                #{s.no} · {s.user} · {stamp(s.opened)}
              </option>
            ))}
          </select>
          {!active && shift?.closed && (
            <button className="primary" onClick={() => select(0)}>
              <Wallet /> Open new shift
            </button>
          )}
          {shift && (
            <button
              onClick={() =>
                csv(
                  [
                    ...summary,
                    [],
                    ["Time", "Reason", "Movement ₹"],
                    ...moves,
                    [],
                    fields,
                    ...rawRows,
                  ],
                  "Drawer-Shift-" + shift.no,
                )
              }
            >
              <Download /> Export shift
            </button>
          )}
        </div>
        <button onClick={back}>Back to checkout</button>
      </div>
      {shift && (
        <article>
          <h3>
            Shift #{shift.no} · {shift.user}
          </h3>
          <p>
            {stamp(shift.opened)} —{" "}
            {shift.closed
              ? stamp(shift.closed) + " · Closed by " + shift.closedBy
              : "Open"}
          </p>
          <div className="drawerStats">
            {[
              ["Opening float", shift.opening],
              ["Net cash payments", report.tenders.Cash],
              ["Cash in / out", report.movement],
              ["Expected cash", report.expected],
              ["Net sales", report.sales],
              ["UPI", report.tenders.UPI],
              ["Card", report.tenders.Card],
              ["Bank", report.tenders.Bank],
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <strong>{M(v)}</strong>
              </div>
            ))}
          </div>
          {shift.closed && (
            <>
              <h3>
                Counted {M(shift.counted)} · Variance {M(report.variance)}
              </h3>
              <p>{shift.note}</p>
            </>
          )}
        </article>
      )}
      {!shift?.closed && (!active || own || owner) && (
        <article>
          {active && own ? (
            <div className="tabs">
              {[
                ["in", "Cash in", ArrowDownLeft],
                ["out", "Cash out", ArrowUpRight],
                ["close", "Close shift", Lock],
              ].map(([k, title, Icon]: any) => (
                <button
                  key={k}
                  className={type === k ? "active" : ""}
                  onClick={() => {
                    A(k);
                    reset();
                  }}
                >
                  <Icon />
                  {title}
                </button>
              ))}
            </div>
          ) : (
            <h3>{active ? "Owner override" : "Start a cashier shift"}</h3>
          )}
          <p>
            {!active
              ? "Count the float before your first sale. This drawer will be assigned to " +
                user +
                "."
              : type === "close"
                ? "Count all notes and coins. Explain any shortage, excess or owner override."
                : "Use for float changes and safe drops. Record purchases, receipts and expenses through their own documents."}
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const variance = active ? paise(amount) - report.expected : 0;
              if (
                type === "close" &&
                (variance !== 0 || !own) &&
                !note.trim()
              ) {
                return apply({ type, amount: paise(amount), note });
              }
              if (
                type === "close" &&
                !confirm(
                  "Close shift #" +
                    active.no +
                    " with " +
                    M(paise(amount)) +
                    " counted?",
                )
              )
                return;
              if (await apply({ type, amount: paise(amount), note })) {
                select(type === "close" ? active.no : 0);
                if (type === "open") back();
              }
            }}
          >
            <div className="form">
              <label>
                {label} (₹)
                <input
                  autoFocus
                  required
                  type="number"
                  min={type === "in" || type === "out" ? "0.01" : "0"}
                  step="0.01"
                  value={amount}
                  onChange={(e) => V(e.target.value)}
                />
              </label>
              {active && (
                <label>
                  Reason / note
                  {type === "in" ||
                  type === "out" ||
                  !own ||
                  (type === "close" &&
                    amount !== "" &&
                    paise(amount) !== report.expected)
                    ? " *"
                    : ""}
                  <input
                    maxLength={250}
                    required={
                      type === "in" ||
                      type === "out" ||
                      !own ||
                      (type === "close" &&
                        amount !== "" &&
                        paise(amount) !== report.expected)
                    }
                    value={note}
                    onChange={(e) => N(e.target.value)}
                  />
                </label>
              )}
            </div>
            <div className="row">
              <button id="submit" className="primary">
                <Wallet />
                {type === "open"
                  ? "Open shift"
                  : type === "close"
                    ? "Confirm close"
                    : "Record movement"}
              </button>
              {type === "close" && amount !== "" && (
                <b>Variance {M(paise(amount) - report.expected)}</b>
              )}
            </div>
          </form>
        </article>
      )}
      {active && !own && !owner && !pick && (
        <article>
          Ask {active.user} or the owner to close the current drawer.
        </article>
      )}
      {shift && (
        <article>
          <h3>Drawer movements</h3>
          <Table
            heads={["Time", "Reason", "Amount"]}
            rows={moves.map(([t, n, a]) => [t, n, M(paise(a))])}
          />
          <h3>Payment breakdown</h3>
          <Table heads={fields} rows={rows} />
        </article>
      )}
    </div>
  );
}
import { tenderTotals } from "./model";
