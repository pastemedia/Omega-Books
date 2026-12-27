import React, { useState } from "react";
import {
  date,
  paise,
  money as M,
  available,
  warehouses,
  advanceLeft,
  advanceIndex,
  fulfilmentIndex,
  collections,
  salesProgress,
  dispatchDraft,
  quote,
  sum,
} from "./model";
import { Tags } from "./tracking";
import { Download, Copy, Printer } from "lucide-react";

export function Fulfilment({
  dueOnly,
  db,
  apply,
  preview,
  Table,
  csv,
  receipt,
}) {
  const [tab, T] = useState(dueOnly ? "Reminders" : "Orders"),
    [q, Q] = useState(""),
    [only, O] = useState(!!dueOnly);
  const defaults = {
    id: "",
    date: date(),
    note: "",
    rows: {},
    invoice: "",
    amount: "",
    next: "",
    dueDate: "",
  };
  const [v, V] = useState<any>(defaults);
  const change = (patch) => V({ ...v, ...patch });
  function select(id = "") {
    V({ ...defaults, id });
  }
  function go(t) {
    T(t);
    Q("");
    select();
    O(false);
  }
  const orders = tab === "Orders",
    ship = tab === "Deliveries",
    adv = tab === "Advances",
    follow = tab === "Reminders";
  const open = React.useMemo(() => collections(db), [db, date()]),
    docs = db.docs,
    sites = warehouses(db);
  const name = (d) => d.person?.name || "Walk-in";
  const index = React.useMemo(() => fulfilmentIndex(db), [db]);
  const applied = React.useMemo(() => advanceIndex(docs), [docs]);
  const progress = (d) => salesProgress(db, d, index);
  const s = docs.find((d) => d.id === v.id);
  const st = s && orders ? progress(s) : null;
  const pending = st && ["Open", "Partial"].includes(st.status);
  const advances = docs.filter(
    (d) => d.kind === "Receipt" && advanceLeft(docs, d, applied) > 0,
  );
  const credits = (party) =>
    sum(
      advances.filter((d) => d.party === party),
      (d) => advanceLeft(docs, d, applied),
    );
  const list = orders
    ? docs.filter((d) => d.kind === "Sales order")
    : ship
      ? docs.filter((d) => d.kind === "Delivery challan")
      : adv
        ? advances
        : open.filter((r) => !only || r.followUpDue).map((r) => r.d);
  const heads = orders
    ? ["Order", "Customer", "Warehouse", "Promised", "Value", "Status"]
    : ship
      ? ["Challan", "Order", "Date", "Customer", "Invoice", "Total"]
      : adv
        ? ["Receipt", "Date", "Customer", "Received", "Available"]
        : [
            "Invoice",
            "Customer",
            "Due date",
            "Outstanding",
            "Status",
            "Next follow-up",
          ];
  const byID = new Map<string, (typeof open)[number]>(
    open.map((r) => [r.d.id, r]),
  );
  const lookup = (d) => byID.get(d.id);
  const rows = list.map((d) =>
    orders
      ? [
          d.no,
          name(d),
          sites.find((w) => w.id === (d.site || ""))?.name,
          d.promised || "—",
          M(d.total),
          progress(d).status,
        ]
      : ship
        ? [
            d.no,
            d.orderNo || "—",
            d.date,
            name(d),
            d.sourceNo || "Standalone",
            M(d.total),
          ]
        : adv
          ? [
              d.no,
              d.date,
              name(d),
              M(d.total),
              M(advanceLeft(docs, d, applied)),
            ]
          : [
              d.no,
              name(d),
              d.dueDate || "—",
              M(lookup(d).amount),
              lookup(d).status,
              lookup(d).last?.next || "—",
            ],
  );
  const rawRows = list.map((d) =>
    orders
      ? [
          d.no,
          name(d),
          sites.find((w) => w.id === (d.site || ""))?.name,
          d.promised || "",
          d.total / 100,
          progress(d).status,
        ]
      : ship
        ? [
            d.no,
            d.orderNo || "",
            d.date,
            name(d),
            d.sourceNo || "Standalone",
            d.total / 100,
          ]
        : adv
          ? [
              d.no,
              d.date,
              name(d),
              d.total / 100,
              advanceLeft(docs, d, applied) / 100,
            ]
          : [
              d.no,
              name(d),
              d.dueDate || "",
              lookup(d).amount / 100,
              lookup(d).status,
              lookup(d).last?.next || "",
            ],
  );
  const visible = rows
    .map((row, j) => ({ row, raw: rawRows[j], d: list[j] }))
    .filter((r) => r.row.join(" ").toLowerCase().includes(q.toLowerCase()));
  const target = s && follow ? lookup(s) : null;
  const message = target
    ? "Hello " +
      name(s) +
      ", our records show " +
      M(target.amount) +
      " outstanding on invoice " +
      s.no +
      " dated " +
      s.date +
      (s.dueDate ? ", due " + s.dueDate : "") +
      (credits(s.party)
        ? ". We also have " +
          M(credits(s.party)) +
          " in unapplied advances on your account. Please confirm how to allocate them."
        : ". Please share the payment reference if already paid.") +
      " Thank you, " +
      db.settings.name +
      "."
    : "";
  const invoices =
    s && adv
      ? open.filter((r) => r.d.party === s.party && r.d.date <= v.date)
      : [];
  let total = "",
    dispatchError = "";
  if (pending) {
    try {
      const draft = dispatchDraft(db, s, v);
      if (draft.lines.length) total = M(quote(db, draft).total);
    } catch (e) {
      dispatchError = e.message;
    }
  }
  const [copied, setCopied] = useState(false);
  async function submit(type) {
    const result = await apply({ ...v, type, amount: paise(v.amount) });
    if (result) {
      if (type === "dispatch") {
        go("Deliveries");
        select(result.docs[1].id);
      } else if (type === "follow") select(v.id);
      else select();
    }
  }
  const edit = (j, p) =>
    change({ rows: { ...v.rows, [j]: { ...v.rows[j], ...p } } });
  return (
    <div className="finance till dispatch">
      <div className="tabs">
        {["Orders", "Deliveries", "Advances", "Reminders"].map((t) => (
          <button
            key={t}
            className={t === tab ? "active" : ""}
            onClick={() => go(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {s && (
        <article>
          <div className="row">
            <h3>
              {s.no} · {name(s)} · {M(s.total)}
            </h3>
            <button onClick={() => preview(s)}>
              <Printer /> Preview
            </button>
            <button onClick={() => select()}>Done</button>
          </div>
          {orders && (
            <>
              <p>
                {st.status} ·{" "}
                {s.promised ? "Promised " + s.promised : "No promised date"} ·{" "}
                {s.note}
                {st.closed && " · " + st.closed.note + " · " + st.closed.user}
              </p>
              {st.shipments.map((d) => (
                <button key={d.id} onClick={() => preview(d)}>
                  {d.no} · {M(d.total)}
                </button>
              ))}
              {pending && (
                <>
                  <div className="row">
                    <h3>Dispatch quantities</h3>
                    <button
                      onClick={() =>
                        change({
                          rows: Object.fromEntries(
                            st.remaining.map((qty, j) => [
                              j,
                              { ...v.rows[j], qty },
                            ]),
                          ),
                        })
                      }
                    >
                      Fill remaining
                    </button>
                  </div>
                  {s.lines.map((l, j) => {
                    const i = db.items.find((i) => i.id === l.id);
                    return (
                      <div className="receiptLine" key={j}>
                        <label>
                          {l.name} · {st.remaining[j]} of {l.qty} remaining{" "}
                          {i && !i.service
                            ? " · " + available(i, s.site) + " available"
                            : ""}
                          <input
                            aria-label={"Dispatch " + l.name}
                            disabled={!st.remaining[j]}
                            type="number"
                            min="0"
                            step=".001"
                            max={st.remaining[j]}
                            value={v.rows[j]?.qty ?? ""}
                            placeholder="0"
                            onChange={(e) =>
                              edit(j, {
                                qty: e.target.value === "" ? "" : +e.target.value,
                              })
                            }
                          />
                        </label>
                        {!!v.rows[j]?.qty && (
                          <Tags
                            item={i}
                            site={s.site}
                            value={v.rows[j]}
                            onChange={(p) => edit(j, p)}
                          />
                        )}
                      </div>
                    );
                  })}
                  <div className="form">
                    <label>
                      Dispatch date
                      <input
                        type="date"
                        min={s.date}
                        value={v.date}
                        onChange={(e) => change({ date: e.target.value })}
                      />
                    </label>
                    <label>
                      Invoice due date
                      <input
                        type="date"
                        min={v.date}
                        value={v.dueDate}
                        onChange={(e) => change({ dueDate: e.target.value })}
                      />
                    </label>
                    <label>
                      Transport / closure reason
                      <input
                        value={v.note}
                        onChange={(e) => change({ note: e.target.value })}
                      />
                    </label>
                  </div>
                  {dispatchError && (
                    <p className="alert" role="alert">
                      {dispatchError}
                    </p>
                  )}
                  <p>
                    A credit invoice and delivery challan will be posted
                    together. Available advances {M(credits(s.party))}.
                  </p>
                  <div className="row">
                    <button
                      className="primary"
                      disabled={!!dispatchError}
                      onClick={() =>
                        confirm("Post invoice and delivery challan for " + total + "?") &&
                        submit("dispatch")
                      }
                    >
                      Dispatch & invoice {total}
                    </button>
                    <button
                      onClick={() => {
                        if (!String(v.note || "").trim())
                          return submit("close");
                        if (
                          confirm(
                            "Close all remaining quantities without shipping?",
                          )
                        )
                          submit("close");
                      }}
                    >
                      Close remainder
                    </button>
                  </div>
                </>
              )}
            </>
          )}
          {ship && (
            <>
              <p>
                {s.orderNo || "Standalone challan"} · {s.date} · {s.operator} · {s.note}
              </p>
              {s.invoiceId && docs.find((d) => d.id === s.invoiceId) && (
                <button
                  className="primary"
                  onClick={() => preview(docs.find((d) => d.id === s.invoiceId))}
                >
                  Open invoice {s.sourceNo}
                </button>
              )}
            </>
          )}
          {adv && (
            <>
              <p>
                Available credit {M(advanceLeft(docs, s, applied))} · Applying
                this receipt records no new cash.
              </p>
              <div className="form">
                <label>
                  Application date
                  <input
                    type="date"
                    min={s.date}
                    value={v.date}
                    onChange={(e) =>
                      change({ date: e.target.value, invoice: "", amount: "" })
                    }
                  />
                </label>
                <label>
                  Open invoice
                  <select
                    value={v.invoice}
                    onChange={(e) => {
                      const r = invoices.find((r) => r.d.id === e.target.value);
                      change({
                        invoice: e.target.value,
                        amount: r
                          ? Math.min(r.amount, advanceLeft(docs, s, applied)) /
                            100
                          : "",
                      });
                    }}
                  >
                    <option value="">
                      {invoices.length
                        ? "Select invoice"
                        : "No open invoices dated on/before " + v.date}
                    </option>
                    {invoices.map((r) => (
                      <option key={r.d.id} value={r.d.id}>
                        {r.d.no} · {M(r.amount)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Amount to apply (₹)
                  <input
                    type="number"
                    min=".01"
                    step=".01"
                    value={v.amount}
                    onChange={(e) => change({ amount: e.target.value })}
                  />
                </label>
                <label>
                  Note (optional)
                  <input
                    value={v.note || ""}
                    onChange={(e) => change({ note: e.target.value })}
                  />
                </label>
              </div>
              <button
                className="primary"
                disabled={!v.invoice}
                onClick={() =>
                  confirm("Apply advance of " + M(paise(v.amount)) + " to this invoice?") &&
                  submit("advance")
                }
              >
                Apply advance
              </button>
            </>
          )}
          {target && (
            <>
              <p>
                {target.status} · {s.person?.phone} · Unapplied advances{" "}
                {M(credits(s.party))}
              </p>
              <textarea
                aria-label="Reminder text"
                readOnly
                rows={3}
                value={message}
                onFocus={(e) => e.target.select()}
              />
              <div className="row">
                <button
                  onClick={() =>
                    navigator.clipboard
                      .writeText(message)
                      .then(() => {
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      })
                      .catch(() => {})
                  }
                >
                  <Copy /> {copied ? "Copied!" : "Copy reminder"}
                </button>
                <button onClick={() => receipt(s.party, s.id, target.amount)}>
                  Record payment
                </button>
              </div>
              <div className="form">
                <label>
                  Follow-up note
                  <input
                    value={v.note}
                    onChange={(e) => change({ note: e.target.value })}
                  />
                </label>
                <label>
                  Next follow-up
                  <input
                    type="date"
                    min={date()}
                    value={v.next}
                    onChange={(e) => change({ next: e.target.value })}
                  />
                </label>
              </div>
              <button className="primary" onClick={() => submit("follow")}>
                Save follow-up
              </button>
              {(db.fulfilment?.notes || [])
                .filter((n) => n.id === s.id)
                .map((n, i) => (
                  <p key={i}>
                    {n.date} · {n.user} · {n.note}{" "}
                    {n.next && " · Next " + n.next}
                  </p>
                ))}
            </>
          )}
        </article>
      )}
      <article>
        <div className="row controls">
          <h3>
            {tab} · {visible.length}
          </h3>
          <input
            placeholder="Filter records"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          {adv && (
            <button onClick={() => receipt("", "advance", 0)}>
              New advance
            </button>
          )}
          {follow && (
            <button className={only ? "primary" : ""} onClick={() => O(!only)}>
              Due for follow-up
            </button>
          )}
          <button
            onClick={() =>
              csv(
                [heads, ...visible.map((r) => r.raw)],
                "fulfilment-" + tab.toLowerCase(),
              )
            }
          >
            <Download /> Export CSV
          </button>
        </div>
        <Table
          heads={heads}
          rows={visible.map((r) => r.row)}
          click={(j) => select(visible[j].d.id)}
        />
        {adv && (
          <>
            <h3>Application history</h3>
            <Table
              heads={["Date", "Receipt", "Invoice", "Applied"]}
              rows={docs
                .filter((d) => d.kind === "Advance applied")
                .map((d) => [
                  d.date,
                  d.sourceNo,
                  d.allocations?.[0]?.no || "—",
                  M(d.total),
                ])}
            />
          </>
        )}
      </article>
    </div>
  );
}
