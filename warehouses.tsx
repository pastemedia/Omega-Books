import { Tags, Tracking } from "./tracking";
import React, { useState } from "react";
import { warehouses, available, date, money, paise } from "./model";
import { ArrowRightLeft, Download, Plus, Trash2 } from "lucide-react";
export function Warehouses({ db, apply, Form, Table, csv }) {
  const sites = warehouses(db),
    options = sites.map((w) => [w.id, w.name]),
    name = (id) => sites.find((w) => w.id === id)?.name;
  const { rules = [], transfers = [] } = db.distribution || {},
    goods = db.items.filter((i) => !i.service);
  const choices = (items) => items.map((i) => [i.id, i.name + " · " + i.sku]);
  const [tab, T] = useState("Stock"),
    [site, N] = useState(""),
    [query, Q] = useState(""),
    [editingRule, setEditingRule] = useState<any>(null),
    [renaming, setRenaming] = useState<any>(null);
  const [v, V] = useState<any>({
    item: goods[0]?.id || "",
    from: "",
    to: sites[1]?.id || "",
    qty: 1,
    date: date(),
    note: "",
  });
  const [r, R] = useState({
    item: db.items[0]?.id || "",
    party: "",
    min: 1,
    rate: 0,
  });
  const activeTransferItem = goods.find((i) => i.id === v.item)?.id || goods[0]?.id || "";
  const activeRateItem = db.items.find((i) => i.id === r.item)?.id || db.items[0]?.id || "";
  const activeTo = sites.some((w) => w.id === v.to) ? v.to : sites[1]?.id || "";
  const item = goods.find((i) => i.id === activeTransferItem),
    rateItem = db.items.find((i) => i.id === activeRateItem);
  const stock = tab === "Stock",
    prices = tab === "Price lists";
  const movements = tab === "Movements";
  const [filter, F] = useState("*");
  const heads = movements
    ? [
        "Date",
        "Reference",
        "Type",
        "Warehouse",
        "Product",
        "Batch / serial",
        "In",
        "Out",
      ]
    : stock
      ? ["SKU", "Product", "Unit", ...sites.map((w) => w.name), "Total"]
      : prices
        ? ["Product", "Applies to", "Min. quantity", "Unit price"]
        : ["Reference", "Date", "Product", "From", "To", "Quantity", "Note"];
  const historyRows = React.useMemo(() => {
    const items = new Map(db.items.map((i) => [i.id, i.name]));
    const rows: any[] = [];
    function add(d, w, id, q, kind, code = "") {
      if (filter !== "*" && filter !== w) return;
      rows.push([
        d.date,
        d.no,
        kind,
        name(w),
        items.get(id) || id,
        code,
        q > 0 ? q : "",
        q < 0 ? -q : "",
      ]);
    }
    for (const d of db.docs)
      for (const m of d.movements || [])
        add(d, d.site || "", m.id, m.q, d.kind, m.code);
    for (const t of transfers) {
      add(t, t.from, t.item, -t.qty, "Transfer", t.serials || t.batch);
      add(t, t.to, t.item, t.qty, "Transfer", t.serials || t.batch);
    }
    return rows.sort((a, b) => b[0].localeCompare(a[0]));
  }, [db.items, db.docs, transfers, filter, sites]);
  const rows = movements
    ? historyRows
    : stock
      ? goods.map((i) => [
          i.sku,
          i.name,
          i.unit,
          ...sites.map((w) => available(i, w.id)),
          i.stock,
        ])
      : prices
        ? rules.map((a) => [
            db.items.find((i) => i.id === a.item)?.name || a.item,
            a.party
              ? db.parties.find((p) => p.id === a.party)?.name || a.party
              : "Wholesale",
            a.min,
            money(a.price),
          ])
        : transfers.map((t) => [
            t.no,
            t.date,
            t.name,
            name(t.from),
            name(t.to),
            t.qty + " " + t.unit,
            t.note,
          ]);
  const rawRows = movements
    ? historyRows
    : stock
      ? goods.map((i) => [
          i.sku,
          i.name,
          i.unit,
          ...sites.map((w) => available(i, w.id)),
          i.stock,
        ])
      : prices
        ? rules.map((a) => [
            db.items.find((i) => i.id === a.item)?.name || a.item,
            a.party
              ? db.parties.find((p) => p.id === a.party)?.name || a.party
              : "Wholesale",
            a.min,
            a.price / 100,
          ])
        : transfers.map((t) => [
            t.no,
            t.date,
            t.name,
            name(t.from),
            name(t.to),
            t.qty,
            t.note,
          ]);
  const visible = rows
    .map((row, j) => ({ row, raw: rawRows[j], j }))
    .filter(({ row }) =>
      row.join(" ").toLowerCase().includes(query.toLowerCase()),
    );
  return (
    <div className="finance depot">
      <div className="tabs">
        {[
          "Stock",
          "Transfers",
          "Movements",
          "Price lists",
          "Batches & serials",
          "Stock count",
          "Labels",
        ].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => {
              T(t);
              Q("");
              setEditingRule(null);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {["Batches & serials", "Stock count", "Labels"].includes(tab) ? (
        <Tracking
          key={tab}
          tab={tab}
          db={db}
          apply={apply}
          Table={Table}
          csv={csv}
        />
      ) : (
        <>
          <article>
            {movements ? (
              <label>
                Warehouse{" "}
                <select
                  aria-label="Filter warehouse"
                  value={filter}
                  onChange={(e) => F(e.target.value)}
                >
                  <option value="*">All warehouses</option>
                  {sites.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : stock ? (
              <>
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    apply({ type: "site", name: site }, () => {
                      N("");
                      if (!v.to) V({ ...v, to: "W1" });
                    });
                  }}
                >
                  <input
                    placeholder="Warehouse name"
                    aria-label="Warehouse name"
                    required
                    maxLength={60}
                    value={site}
                    onChange={(e) => N(e.target.value)}
                  />
                  <button className="primary">
                    <Plus /> Add warehouse
                  </button>
                </form>
                {sites.length > 0 && (
                  <div className="row" style={{ marginTop: 8, flexWrap: "wrap", gap: 6 }}>
                    {sites.map((w) =>
                      renaming?.id === w.id ? (
                        <form
                          key={w.id}
                          className="row"
                          style={{ gap: 4, width: "auto" }}
                          onSubmit={(e) => {
                            e.preventDefault();
                            apply(
                              { type: "renameWarehouse", id: w.id, name: renaming.name },
                              () => setRenaming(null),
                            );
                          }}
                        >
                          <input
                            aria-label={"Rename " + w.name}
                            required
                            maxLength={60}
                            value={renaming.name}
                            onChange={(e) =>
                              setRenaming({ ...renaming, name: e.target.value })
                            }
                            style={{ width: 150 }}
                          />
                          <button className="primary" type="submit">
                            Save
                          </button>
                          <button type="button" onClick={() => setRenaming(null)}>
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setRenaming({ id: w.id, name: w.name })}
                        >
                          Rename {w.name}
                        </button>
                      ),
                    )}
                  </div>
                )}
              </>
            ) : prices ? (
              <form
                ref={(el) => {
                  if (editingRule && el)
                    el.scrollIntoView?.({ block: "nearest" });
                }}
                onSubmit={(e) => {
                  e.preventDefault();
                  apply(
                    {
                      type: "rate",
                      item: activeRateItem,
                      party: r.party,
                      min: r.min,
                      price: paise(r.rate),
                      ...(editingRule ? { replace: editingRule } : {}),
                    },
                    () => setEditingRule(null),
                  );
                }}
              >
                {editingRule && (
                  <p className="alert row" style={{ justifyContent: "space-between" }}>
                    <span>
                      Editing rate for{" "}
                      {db.items.find((i) => i.id === editingRule.item)?.name ||
                        editingRule.item}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingRule(null)}
                    >
                      Cancel
                    </button>
                  </p>
                )}
                <Form
                  v={{ ...r, item: activeRateItem }}
                  set={R}
                  fields={[
                    ["item", "Product", choices(db.items)],
                    [
                      "party",
                      "Price list",
                      [
                        ["", "Wholesale · all customers"],
                        ...db.parties.map((p) => [p.id, p.name]),
                      ],
                    ],
                    [
                      "min",
                      "Minimum quantity",
                      "number",
                      { min: 0.001, step: 0.001 },
                    ],
                    [
                      "rate",
                      "Unit price (₹)",
                      "number",
                      { min: 0.01, step: 0.01 },
                    ],
                  ]}
                />
                <p>
                  Standard price {money(rateItem?.price || 0)} · Customer rates
                  take priority. Saving the same product, list and quantity
                  replaces the rate.
                </p>
                <button className="primary" disabled={!rateItem}>
                  Save rate
                </button>
              </form>
            ) : sites.length < 2 ? (
              <p>
                Add a second warehouse under Stock to start transferring items.
              </p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  apply(
                    {
                      type: "transfer",
                      ...v,
                      item: activeTransferItem,
                      to: activeTo,
                    },
                    () =>
                      V({
                        ...v,
                        item: activeTransferItem,
                        to: activeTo,
                        date: date(),
                        qty: 1,
                        note: "",
                        serials: "",
                        batch: "",
                      }),
                  );
                }}
              >
                <Form
                  v={{ ...v, item: activeTransferItem, to: activeTo }}
                  set={(n) =>
                    V(
                      n.item !== activeTransferItem || n.from !== v.from
                        ? { ...n, serials: "", batch: "" }
                        : n,
                    )
                  }
                  fields={[
                    ["item", "Product", choices(goods)],
                    ["date", "Transfer date", "date"],
                    ["from", "From warehouse", options],
                    ["to", "To warehouse", options],
                    [
                      "qty",
                      "Transfer quantity",
                      "number",
                      {
                        min: 0.001,
                        max: item ? available(item, v.from) : undefined,
                        step: 0.001,
                        required: true,
                      },
                    ],
                    ["note", "Reference or reason"],
                  ]}
                />
                <Tags
                  item={item}
                  site={v.from}
                  value={v}
                  onChange={(patch) => V({ ...v, ...patch })}
                />
                <p>
                  Available at {name(v.from)} ·{" "}
                  {item ? available(item, v.from) : 0} {item?.unit}
                  {v.from === activeTo &&
                    " · Choose a different destination warehouse."}
                </p>
                <button
                  className="primary"
                  disabled={!item || v.from === activeTo}
                >
                  <ArrowRightLeft /> Transfer stock
                </button>
              </form>
            )}
          </article>
          <article>
            <div className="row controls">
              <h3>
                {stock
                  ? "Stock by warehouse"
                  : prices
                    ? "Saved rates"
                    : movements
                      ? "Stock movements"
                      : "Transfer history"}
              </h3>
              <input
                aria-label="Filter records"
                placeholder="Filter records"
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
              <button
                onClick={() =>
                  csv(
                    [heads, ...visible.map((v) => v.raw)],
                    "warehouses-" + tab.toLowerCase().replace(/\s+/g, "-"),
                  )
                }
              >
                <Download /> Export CSV
              </button>
            </div>
            <Table
              heads={prices ? [...heads, "Action"] : heads}
              rows={visible.map(({ row, j }) =>
                prices
                  ? [
                      ...row,
                      <span className="row">
                        <button
                          onClick={() => {
                            const a = rules[j];
                            setEditingRule({ ...a });
                            R({
                              item: a.item,
                              party: a.party,
                              min: a.min,
                              rate: a.price / 100,
                            });
                          }}
                        >
                          Edit
                        </button>
                        <button
                          aria-label="Remove rate"
                          onClick={() =>
                            confirm("Remove this rate from future bills?") &&
                            apply({ ...rules[j], type: "remove" })
                          }
                        >
                          <Trash2 />
                        </button>
                      </span>,
                    ]
                  : row,
              )}
            />
          </article>
        </>
      )}
    </div>
  );
}
