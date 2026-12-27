import React, { useState } from "react";
import {
  date,
  money as M,
  paise,
  orderStatus,
  procurementIndex,
  reorderPlan,
  supplierPrices,
  warehouses,
} from "./model";
import { Tags } from "./tracking";
import { Download, Printer, ArrowRight } from "lucide-react";
export function Buying({ db, owner, apply, draft, preview, Table, csv }) {
  const [tab, T] = useState("Orders"),
    [site, W] = useState(""),
    [id, S] = useState(""),
    [query, Q] = useState("");
  const [rows, R] = useState<any>({}),
    [day, D] = useState(date()),
    [note, N] = useState("");
  const [item, I] = useState(db.items[0]?.id || ""),
    [party, P] = useState(db.parties[0]?.id || ""),
    [price, V] = useState(""),
    [expiry, E] = useState("");
  const orders = db.docs.filter((d) => d.kind === "Purchase order"),
    receipts = db.docs.filter((d) => d.kind === "Goods receipt");
  const sites = warehouses(db),
    location = (id) => sites.find((s) => s.id === (id || ""))?.name;
  const names = React.useMemo(
    () => new Map(db.parties.map((p) => [p.id, p.name])),
    [db.parties],
  );
  const name = (id) => names.get(id) || "—";
  const bills = React.useMemo(
    () =>
      new Map<any, any>(
        db.docs.filter((d) => d.receiptId).map((d) => [d.receiptId, d]),
      ),
    [db.docs],
  );
  const bill = (r) => bills.get(r.id);
  const index = React.useMemo(() => procurementIndex(db), [db]);
  const selected = db.docs.find((d) => d.id === id);
  const buying = tab === "Orders",
    received = tab === "Receipts",
    rates = tab === "Supplier prices";
  const suppliers = React.useMemo(() => {
    const filtered = db.parties.filter((p) => p.type !== "Customer");
    return filtered.length ? filtered : db.parties;
  }, [db.parties]);
  const activeItem = db.items.find((i) => i.id === item)?.id || db.items[0]?.id || "";
  const activeParty = suppliers.find((p) => p.id === party)?.id || suppliers[0]?.id || "";
  const list = React.useMemo(
    () =>
      buying
        ? orders
        : received
          ? receipts
          : rates
            ? supplierPrices(db, activeItem)
            : reorderPlan(db, site),
    [db, tab, site, activeItem, date()],
  );
  const heads = buying
    ? ["Order", "Date", "Supplier", "Warehouse", "Total", "Status"]
    : received
      ? ["Receipt", "Date", "Supplier", "Order", "Value", "Bill"]
      : rates
        ? ["Supplier", "Source", "Date", "Valid until", "Net unit price"]
        : [
            "Item",
            "On hand",
            "Open PO",
            "Threshold",
            "Suggested",
            "Best supplier",
            "Unit cost",
          ];
  const data = list.map((d) =>
    buying
      ? [
          d.no,
          d.date,
          d.person?.name,
          location(d.site),
          M(d.total),
          orderStatus(db, d, index).status,
        ]
      : received
        ? [
            d.no,
            d.date,
            d.person?.name,
            d.sourceNo,
            M(d.total),
            bill(d)?.no || "Awaiting bill",
          ]
        : rates
          ? [name(d.party), d.source, d.date, d.expiry || "—", M(d.price)]
          : [
              d.i.name,
              d.stock,
              d.incoming,
              d.level,
              d.qty,
              name(d.offer?.party),
              M(d.offer?.price ?? d.i.cost),
            ],
  );
  const rawRows = list.map((d) =>
    buying
      ? [
          d.no,
          d.date,
          d.person?.name,
          location(d.site),
          d.total / 100,
          orderStatus(db, d, index).status,
        ]
      : received
        ? [
            d.no,
            d.date,
            d.person?.name,
            d.sourceNo,
            d.total / 100,
            bill(d)?.no || "Awaiting bill",
          ]
        : rates
          ? [name(d.party), d.source, d.date, d.expiry || "", d.price / 100]
          : [
              d.i.name,
              d.stock,
              d.incoming,
              d.level,
              d.qty,
              name(d.offer?.party),
              (d.offer?.price ?? d.i.cost) / 100,
            ],
  );
  const visible = data
    .map((row, j) => ({ row, raw: rawRows[j], d: list[j] }))
    .filter((v) => v.row.join(" ").toLowerCase().includes(query.toLowerCase()));
  function select(id = "") {
    S(id);
    R({});
    N("");
    D(date());
  }
  function change(t) {
    T(t);
    select();
    Q("");
  }
  function update(j, patch) {
    R({ ...rows, [j]: { ...rows[j], ...patch } });
  }
  async function act(type) {
    if (
      type === "close" &&
      !note.trim()
    )
      return apply({ type, id, rows, date: day, note, ref: note });
    if (
      type === "reject" &&
      !note.trim()
    )
      return apply({ type, id, rows, date: day, note, ref: note });
    const billPrices =
      type === "bill" && selected
        ? selected.lines.map((l, j) =>
            rows[j]?.price !== undefined && rows[j]?.price !== ""
              ? Math.round(Number(rows[j].price) * 100)
              : l.price,
          )
        : undefined;
    if (
      await apply({
        type,
        id,
        rows,
        ...(billPrices ? { prices: billPrices } : {}),
        date: day,
        note,
        ref: note,
      })
    ) {
      if (type === "receive") change("Receipts");
      else if (type === "bill") select();
      else {
        N("");
        R({});
      }
    }
  }
  const status = selected && buying ? orderStatus(db, selected, index) : null;
  const pending = status?.status === "Pending",
    canReceive = ["Approved", "Partial"].includes(status?.status);
  return (
    <div className="finance till procurement">
      <div className="tabs">
        {["Orders", "Receipts", "Supplier prices", "Reorder"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => change(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {selected && (
        <article ref={(el) => el?.scrollIntoView?.({ block: "nearest" })}>
          <div className="row">
            <h3>
              {selected.no} · {selected.person?.name} ·{" "}
              {location(selected.site)}
            </h3>
            <button onClick={() => preview(selected)}>
              <Printer /> Preview
            </button>
            <button onClick={() => select()}>Done</button>
          </div>
          {status?.events.map((e, j) => (
            <p key={j}>
              {e.type[0].toUpperCase() + e.type.slice(1)} · {e.user} ·{" "}
              {new Date(e.time).toLocaleString()} {e.note}
            </p>
          ))}
          <Table
            heads={[
              "Product",
              "Unit price",
              buying ? "Ordered" : "Received",
              ...(buying ? ["Outstanding"] : []),
            ]}
            rows={selected.lines.map((l, j) => [
              l.name,
              received && !bill(selected) ? (
                <input
                  aria-label={"Bill price " + l.name}
                  type="number"
                  min="0"
                  step="0.01"
                  value={rows[j]?.price ?? l.price / 100}
                  onChange={(e) => update(j, { price: e.target.value })}
                  style={{ width: 100 }}
                />
              ) : (
                M(l.price)
              ),
              l.qty,
              ...(buying ? [status.remaining[j]] : []),
            ])}
          />
          {status?.legacy && (
            <button onClick={() => preview(status.legacy)}>
              View prior purchase {status.legacy.no}
            </button>
          )}
          {pending && !owner && <p>Awaiting owner approval</p>}
          {canReceive && (
            <>
              <div className="row">
                <h3>Receive delivery</h3>
                <button
                  onClick={() =>
                    R(
                      Object.fromEntries(
                        status.remaining.map((qty, j) => [
                          j,
                          { ...rows[j], qty },
                        ]),
                      ),
                    )
                  }
                >
                  Fill outstanding
                </button>
              </div>
              {selected.lines.map(
                (l, j) =>
                  status.remaining[j] > 0 && (
                    <div className="receiptLine" key={j}>
                      <label>
                        {l.name} · {l.unit}
                        <input
                          aria-label={"Receive " + l.name}
                          type="number"
                          min="0"
                          max={status.remaining[j]}
                          step=".001"
                          placeholder="0"
                          value={rows[j]?.qty ?? ""}
                          onChange={(e) =>
                            update(j, {
                              qty: e.target.value === "" ? "" : +e.target.value,
                            })
                          }
                        />
                      </label>
                      {!!rows[j]?.qty && (
                        <Tags
                          incoming
                          item={db.items.find((i) => i.id === l.id)}
                          site={selected.site}
                          value={rows[j]}
                          onChange={(p) => update(j, p)}
                        />
                      )}
                    </div>
                  ),
              )}
            </>
          )}
          {received && bill(selected) && (
            <button onClick={() => preview(bill(selected))}>
              Open bill {bill(selected).no}
            </button>
          )}
          {received && !bill(selected) && (
            <p>
              Match the supplier invoice to this receipt for {M(selected.total)}
              . Adjust unit prices above if the supplier bill differs (any
              difference posts to Inventory variance).
            </p>
          )}
          {((pending && owner) ||
            canReceive ||
            (received && !bill(selected))) && (
            <>
              <div className="form">
                {!pending && (
                  <label>
                    {received ? "Invoice date" : "Receipt date"}
                    <input
                      type="date"
                      min={selected.date}
                      value={day}
                      onChange={(e) => D(e.target.value)}
                    />
                  </label>
                )}
                <label>
                  {received ? "Supplier invoice number" : "Reference or reason"}
                  <input value={note} onChange={(e) => N(e.target.value)} />
                </label>
              </div>
              <div className="row">
                {pending && owner && (
                  <>
                    <button
                      className="primary"
                      onClick={() =>
                        confirm("Approve purchase order " + selected.no + "?") &&
                        act("approve")
                      }
                    >
                      Approve order
                    </button>
                    <button
                      onClick={() => {
                        if (!note.trim()) return act("reject");
                        if (confirm("Permanently reject " + selected.no + "?"))
                          act("reject");
                      }}
                    >
                      Reject order
                    </button>
                  </>
                )}
                {canReceive && (
                  <>
                    <button
                      className="primary"
                      onClick={() =>
                        confirm("Post goods receipt for " + selected.no + "?") &&
                        act("receive")
                      }
                    >
                      Post receipt
                    </button>
                    {owner && (
                      <button
                        onClick={() => {
                          if (!note.trim()) return act("close");
                          if (confirm("Close unreceived quantities?"))
                            act("close");
                        }}
                      >
                        Close remainder
                      </button>
                    )}
                  </>
                )}
                {received && (
                  <button
                    className="primary"
                    onClick={() =>
                      confirm("Record supplier bill for " + selected.no + "?") &&
                      act("bill")
                    }
                  >
                    Record supplier bill
                  </button>
                )}
              </div>
            </>
          )}
        </article>
      )}
      {rates && (
        <article>
          <h3>Compare supplier costs</h3>
          <p>
            Latest net purchase cost or current quote per supplier, excluding
            tax. Select a row to draft an order.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await apply({
                  type: "quote",
                  item: activeItem,
                  party: activeParty,
                  price: paise(price),
                  expiry,
                })
              )
                V("");
            }}
          >
            <div className="form">
              <label>
                Product
                <select
                  value={activeItem}
                  onChange={(e) => {
                    I(e.target.value);
                    V("");
                  }}
                >
                  {db.items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} · {i.sku}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Supplier
                <select
                  value={activeParty}
                  onChange={(e) => {
                    P(e.target.value);
                    V("");
                  }}
                >
                  {suppliers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Net unit price (₹)
                <input
                  required
                  type="number"
                  min=".01"
                  step=".01"
                  value={price}
                  onChange={(e) => V(e.target.value)}
                />
              </label>
              <label>
                Valid until
                <input
                  type="date"
                  min={date()}
                  value={expiry}
                  onChange={(e) => E(e.target.value)}
                />
              </label>
            </div>
            <button className="primary" id="submit">
              Save quote
            </button>
          </form>
        </article>
      )}
      {tab === "Reorder" && (
        <article>
          <label>
            Warehouse
            <select value={site} onChange={(e) => W(e.target.value)}>
              {sites.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
          <p>
            When stock plus outstanding orders reaches the threshold, replenish
            to twice the threshold or at least one unit. Select a row to review
            a draft.
          </p>
        </article>
      )}
      <article>
        <div className="row controls">
          <h3>
            {tab} · {visible.length}
          </h3>
          <input
            placeholder="Filter records"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
          <button
            onClick={() =>
              csv(
                [heads, ...visible.map((v) => v.raw)],
                "procurement-" + tab.toLowerCase().replace(/\s+/g, "-"),
              )
            }
          >
            <Download /> Export CSV
          </button>
        </div>
        <Table
          heads={[...heads, ""]}
          rows={visible.map((v) => [...v.row, <ArrowRight size={16} />])}
          click={(j) => {
            const d = visible[j].d;
            if (buying || received) select(d.id);
            else if (rates)
              draft(
                db.items.find((i) => i.id === activeItem),
                d,
                1,
                "",
              );
            else draft(d.i, d.offer, d.qty, site);
          }}
        />
      </article>
    </div>
  );
}
