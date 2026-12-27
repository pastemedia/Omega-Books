import React, { useState } from "react";
import {
  available,
  date,
  warehouses,
  materialPlan,
  productMargins,
  paise,
  money as M,
  sum,
} from "./model";
import { Tags } from "./tracking";
import { Download, Plus, Factory } from "lucide-react";
export function Jobs({
  db,
  apply,
  preview,
  owner,
  Table,
  Form,
  csv,
  flash,
  quick,
  inventory,
}) {
  const products = db.items.filter((i) => !i.service && i.bom?.length),
    jobs = db.jobs || [],
    sites = warehouses(db);
  const siteOptions = sites.map((w) => [w.id, w.name]);
  const [tab, T] = useState("Work orders"),
    [site, W] = useState(""),
    [id, S] = useState(""),
    [query, Q] = useState("");
  const defaults = {
    date: date(),
    note: "",
    tags: {},
    labour: 0,
    overhead: 0,
    checked: false,
    final: false,
  };
  const [v, V] = useState<any>(defaults);
  function select(j) {
    S(j?.id || "");
    V({
      ...defaults,
      qty: j ? Math.round((j.qty - j.finished) * 1000) / 1000 : 1,
    });
  }
  function change(t) {
    T(t);
    select(null);
    Q("");
  }
  function plan() {
    change("Plan");
    V({ ...defaults, site, item: products[0]?.id, qty: 1, waste: 0 });
  }
  const j = jobs.find((j) => j.id === id),
    running = j?.status === "In progress",
    planned = j?.status === "Planned";
  const item = (id) => db.items.find((i) => i.id === id);
  const product = item(j?.item || v.item);
  const docs = db.docs.filter((d) => d.jobId === id);
  const material = tab === "Materials",
    margin = tab === "Profitability",
    archive = tab === "Quick history";
  const entries = material
    ? materialPlan(db, site)
    : margin
      ? productMargins(db)
      : archive
        ? db.docs.filter((d) => d.kind === "Production")
        : jobs;
  const heads = material
    ? ["Material", "Unit", "Required", "On hand", "Shortage"]
    : margin
      ? [
          "Product",
          "Net units",
          "Net sales",
          "Cost of sales",
          "Gross profit",
          "Margin",
        ]
      : archive
        ? ["Reference", "Date", "Products", "Material cost"]
        : [
            "Order",
            "Product",
            "Warehouse",
            "Due",
            "Finished / planned",
            "WIP",
            "Status",
          ];
  const rows = entries.map((r) =>
    material
      ? [r.name, r.unit, r.required, r.stock, r.short]
      : margin
        ? [
            r.name,
            r.qty,
            M(r.revenue),
            M(r.cost),
            M(r.revenue - r.cost),
            r.revenue > 0
              ? (((r.revenue - r.cost) * 100) / r.revenue).toFixed(1) + "%"
              : "—",
          ]
        : archive
          ? [r.no, r.date, r.lines.map((l) => l.name).join(", "), M(r.total)]
          : [
              r.no,
              r.name,
              sites.find((w) => w.id === r.site)?.name,
              r.due || "—",
              r.finished + " / " + r.qty,
              M(r.wip),
              r.status +
                (r.due &&
                r.due < date() &&
                ["Planned", "In progress"].includes(r.status)
                  ? " · Overdue"
                  : ""),
            ],
  );
  const rawRows = entries.map((r) =>
    material
      ? [r.name, r.unit, r.required, r.stock, r.short]
      : margin
        ? [
            r.name,
            r.qty,
            r.revenue / 100,
            r.cost / 100,
            (r.revenue - r.cost) / 100,
            r.revenue > 0
              ? Number((((r.revenue - r.cost) * 100) / r.revenue).toFixed(1))
              : "",
          ]
        : archive
          ? [r.no, r.date, r.lines.map((l) => l.name).join(", "), r.total / 100]
          : [
              r.no,
              r.name,
              sites.find((w) => w.id === r.site)?.name,
              r.due || "",
              r.finished + " / " + r.qty,
              r.wip / 100,
              r.status +
                (r.due &&
                r.due < date() &&
                ["Planned", "In progress"].includes(r.status)
                  ? " · Overdue"
                  : ""),
            ],
  );
  const visible = rows
    .map((row, k) => ({ row, raw: rawRows[k], k }))
    .filter((r) => r.row.join(" ").toLowerCase().includes(query.toLowerCase()));
  async function act(type) {
    if (type === "finish" && (+v.labour || +v.overhead))
      return flash?.("Record or clear the entered costs first.", true);
    const coercedTags = Object.fromEntries(
      Object.entries(v.tags || {}).map(([k, val]: any) =>
        val && typeof val === "object" && "actual" in val && val.actual === ""
          ? [k, { ...val, actual: undefined }]
          : [k, val],
      ),
    );
    const data = await apply({
      ...v,
      tags: coercedTags,
      id,
      type,
      labour: paise(v.labour || 0),
      overhead: paise(v.overhead || 0),
    });
    if (data) {
      T("Work orders");
      select(
        type === "plan" ? data.jobs[0] : data.jobs.find((r) => r.id === id),
      );
    }
  }
  const actual = j?.finished ? Math.round(j.absorbed / j.finished) : 0;
  const netPrice = product
    ? Math.round(
        product.price /
          (db.settings.inclusive && db.settings.tax === "Regular"
            ? 1 + product.rate / 100
            : 1),
      )
    : 0;
  function sheet() {
    const issued = docs.find((d) => d.kind === "Material issue");
    const lines = (
      issued?.lines ||
      j.parts.map((p) => ({
        id: p.id,
        name: p.name,
        unit: p.unit,
        qty: p.used,
        price: p.used ? Math.round(p.cost / p.used) : 0,
        rate: 0,
        net: p.cost,
        tax: 0,
        part: 0,
      }))
    ).slice();
    for (const [name, amount] of [
      ["Labour", j.labour],
      ["Overhead", j.overhead],
    ])
      if (amount)
        lines.push({
          name,
          qty: 1,
          price: amount,
          net: amount,
          rate: 0,
          tax: 0,
          part: 0,
        });
    const total = sum(lines, (l) => l.net);
    preview({
      kind: "Job sheet",
      jobId: j.id,
      no: j.no,
      jobName: j.name,
      warehouseName: sites.find((w) => w.id === j.site)?.name,
      operator: j.createdBy,
      settings: db.settings,
      date: j.date,
      lines,
      total,
      subtotal: total,
      paid: 0,
      tax: 0,
      discount: 0,
      note: [
        j.status,
        j.note,
        j.reason,
        j.due && "Due " + j.due,
        j.qty + " " + j.unit + " planned",
        j.finished + " accepted",
        j.rejected + " rejected",
        "WIP " + M(j.wip),
        issued ? "Output cost " + M(j.absorbed) : "Estimated materials only",
        j.status === "Written off" && "Written off " + M(total - j.absorbed),
      ]
        .filter(Boolean)
        .join(" · "),
    });
  }
  const stats = j
    ? [
        ["Materials", M(j.materials)],
        ["Labour", M(j.labour)],
        ["Overhead", M(j.overhead)],
        ["Work in progress", M(j.wip)],
      ]
    : [
        ["Planned", jobs.filter((x) => x.status === "Planned").length],
        ["In progress", jobs.filter((x) => x.status === "In progress").length],
        ["WIP value", M(sum(jobs, (x) => x.wip))],
        ["Completed", jobs.filter((x) => x.status === "Completed").length],
      ];
  return (
    <div className="finance till factory">
      <div className="row controls">
        <div className="tabs">
          {["Work orders", "Materials", "Profitability", "Quick history"].map(
            (t) => (
              <button
                key={t}
                className={tab === t ? "active" : ""}
                onClick={() => change(t)}
              >
                {t}
              </button>
            ),
          )}
        </div>
        <button onClick={quick}>
          <Factory />
          Quick production
        </button>
      </div>
      {tab === "Plan" ? (
        <article>
          <h3>Plan production</h3>
          {!products.length ? (
            <>
              <p>
                Set a bill of materials on a finished product in Inventory
                first.
              </p>
              <button onClick={inventory}>Open inventory</button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act("plan");
              }}
            >
              <Form
                v={v}
                set={V}
                fields={[
                  [
                    "item",
                    "Finished product",
                    products.map((i) => [i.id, i.name + " · " + i.sku]),
                  ],
                  ["site", "Warehouse", siteOptions],
                  [
                    "qty",
                    "Planned quantity",
                    "number",
                    { min: 0.001, step: 0.001 },
                  ],
                  ["waste", "Material allowance (%)", "number", { step: 0.01 }],
                  ["date", "Order date", "date"],
                  ["due", "Due date", "date"],
                  ["note", "Job / specification reference"],
                ]}
              />
              <Table
                heads={["Material", "Required", "On hand", "Estimated cost"]}
                rows={(product?.bom || []).map((p) => {
                  const i = item(p.id),
                    qty =
                      Math.round(p.qty * v.qty * (1 + v.waste / 100) * 1000) /
                      1000;
                  return [
                    i?.name,
                    qty,
                    i ? available(i, v.site) : "Missing",
                    M(Math.round(qty * (i?.cost || 0))),
                  ];
                })}
              />
              <div className="row">
                <button className="primary" id="submit">
                  Create work order
                </button>
                <button type="button" onClick={() => change("Work orders")}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </article>
      ) : (
        <>
          {tab === "Work orders" && (
            <article>
              <div className="row">
                <h3>
                  {j
                    ? j.no + " · " + j.name + " · " + j.status
                    : "Production overview"}
                </h3>
                {j ? (
                  <>
                    <button onClick={sheet}>Job sheet</button>
                    <button onClick={() => select(null)}>Done</button>
                  </>
                ) : (
                  <button className="primary" id="planJob" onClick={plan}>
                    <Plus />
                    New work order
                  </button>
                )}
              </div>
              <div className="drawerStats">
                {stats.map(([label, value]) => (
                  <div key={label}>
                    <small>{label}</small>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              {j && (
                <>
                  <p>
                    {j.note} · {j.qty} {j.unit} planned · {j.finished} finished
                    · {j.rejected} rejected · Material estimate {M(j.estimate)}{" "}
                    · {j.createdBy}
                  </p>
                  {j.reason && (
                    <p>
                      {j.reason} · {j.cancelledBy}
                    </p>
                  )}
                  {j.finished > 0 && (
                    <p>
                      Output cost {M(j.absorbed)} · Unit cost {M(actual)} ·
                      Estimated gross profit per unit at current net price{" "}
                      {M(netPrice - actual)}
                    </p>
                  )}
                  {(planned || running) && (
                    <>
                      <Form
                        v={v}
                        set={V}
                        fields={[
                          ["date", "Posting date", "date", { min: j.last }],
                          ["note", "Reference or reason"],
                        ]}
                      />
                      {running && (
                        <p className="muted">
                          Date and reference above apply to Conversion costs,
                          Finished output, and Write off WIP (reason required
                          for write-off).
                        </p>
                      )}
                    </>
                  )}
                  {planned && (
                    <>
                      {j.parts.map((p) => (
                        <div key={p.id}>
                          <p>
                            <b>{p.name}</b> · Need {p.used} {p.unit} · Available{" "}
                            {item(p.id)
                              ? available(item(p.id), j.site)
                              : "Missing"}
                          </p>
                          <label>
                            Issue quantity
                            <input
                              type="number"
                              step="0.001"
                              min="0.001"
                              value={v.tags[p.id]?.actual ?? p.used}
                              onChange={(e) =>
                                V({
                                  ...v,
                                  tags: {
                                    ...v.tags,
                                    [p.id]: {
                                      ...v.tags[p.id],
                                      actual:
                                        e.target.value === ""
                                          ? ""
                                          : +e.target.value,
                                    },
                                  },
                                })
                              }
                            />
                          </label>
                          <Tags
                            item={item(p.id)}
                            site={j.site}
                            value={v.tags[p.id] || {}}
                            onChange={(patch) =>
                              V({
                                ...v,
                                tags: {
                                  ...v.tags,
                                  [p.id]: { ...v.tags[p.id], ...patch },
                                },
                              })
                            }
                          />
                        </div>
                      ))}
                      <div className="row">
                        <button
                          className="primary"
                          onClick={() => act("start")}
                        >
                          Issue materials & start
                        </button>
                        <button
                          onClick={() =>
                            confirm("Cancel work order " + j.no + "?") &&
                            act("cancel")
                          }
                        >
                          Cancel order
                        </button>
                      </div>
                    </>
                  )}
                  {running && (
                    <>
                      <h3>Conversion costs</h3>
                      <Form
                        v={v}
                        set={V}
                        fields={[
                          ["labour", "Labour (₹)", "number", { step: 0.01 }],
                          [
                            "overhead",
                            "Overhead (₹)",
                            "number",
                            { step: 0.01 },
                          ],
                        ]}
                      />
                      <button onClick={() => act("cost")}>Record costs</button>
                      <h3>Finished output</h3>
                      <Form
                        v={v}
                        set={V}
                        fields={[
                          [
                            "qty",
                            "Accepted quantity",
                            "number",
                            { step: 0.001 },
                          ],
                          ["checked", "Quality checked", "checkbox"],
                          [
                            "final",
                            "Close and reject remaining units",
                            "checkbox",
                          ],
                        ]}
                      />
                      <Tags
                        item={product}
                        site={j.site}
                        value={v.tags}
                        incoming
                        onChange={(patch) =>
                          V({ ...v, tags: { ...v.tags, ...patch } })
                        }
                      />
                      <div className="row">
                        <button
                          className="primary"
                          onClick={() => {
                            if (
                              !v.final ||
                              confirm(
                                "Close this order and allocate all remaining costs to this output?",
                              )
                            )
                              act("finish");
                          }}
                        >
                          Receive finished goods
                        </button>
                        {owner && (
                          <button
                            onClick={() => {
                              if (!String(v.note || "").trim())
                                return flash?.(
                                  "Enter a reason in Reference or reason first.",
                                  true,
                                );
                              if (
                                confirm(
                                  "Write off all remaining work in progress?",
                                )
                              )
                                act("scrap");
                            }}
                          >
                            Write off remaining WIP
                          </button>
                        )}
                      </div>
                    </>
                  )}
                  {!!docs.length && (
                    <>
                      <h3>Job history</h3>
                      <Table
                        heads={[
                          "Reference",
                          "Date",
                          "Action",
                          "Operator",
                          "Value",
                        ]}
                        rows={docs.map((d) => [
                          d.no,
                          d.date,
                          d.kind,
                          d.operator,
                          M(d.total),
                        ])}
                        click={(i) => preview(docs[i])}
                      />
                    </>
                  )}
                </>
              )}
            </article>
          )}
          <article>
            {material && (
              <>
                <label>
                  Warehouse
                  <select value={site} onChange={(e) => W(e.target.value)}>
                    {sites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  Combined requirements for planned jobs, including allowances.
                  Check batch availability before issuing.
                </p>
              </>
            )}
            {margin && (
              <p>
                All posted sales less returns for manufactured products. Costs
                use the unit costs on those documents. GST is excluded.
              </p>
            )}
            <div className="row controls">
              <h3>{tab}</h3>
              <input
                placeholder="Filter records"
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
              <button
                onClick={() =>
                  csv(
                    [heads, ...visible.map((v) => v.raw)],
                    "manufacturing-" + tab.toLowerCase().replace(/\s+/g, "-"),
                  )
                }
              >
                <Download /> Export CSV
              </button>
            </div>
            <Table
              heads={heads}
              rows={visible.map((v) => v.row)}
              click={
                material || margin
                  ? undefined
                  : (k) => {
                      const r = entries[visible[k].k];
                      if (archive) preview(r);
                      else select(r);
                    }
              }
            />
          </article>
        </>
      )}
    </div>
  );
}
