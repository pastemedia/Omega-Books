import React, { useState } from "react";
import { createPortal } from "react-dom";
import JsBarcode from "jsbarcode";
import {
  date,
  uid,
  available,
  lotQty,
  unassigned,
  money,
  warehouses,
} from "./model";
import { Printer, Download } from "lucide-react";

export function Tags({
  item,
  site,
  value,
  onChange,
  incoming = false,
  mode = item?.tracking,
}) {
  if (!mode) return null;
  const serial = mode === "Serial",
    key = serial ? "serials" : "batch";
  const choices = (item.lots || [])
    .filter((l) => l.site === (site || "") && l.qty > 0)
    .sort((a, b) => (a.expiry || "9999").localeCompare(b.expiry || "9999"));
  const selectedSerials = new Set(
    serial
      ? String(value.serials || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
  );
  const filteredChoices = serial
    ? choices.filter((l) => !selectedSerials.has(l.code))
    : choices;
  const title = serial ? "Serial numbers" : "Batch code";
  return (
    <div className="form tagFields">
      <label>
        {title}
        <input
          aria-label={title}
          placeholder={serial ? "Separate with commas" : "Enter batch"}
          value={value[key] || ""}
          onChange={(e) => onChange({ [key]: e.target.value })}
        />
      </label>
      {incoming && (
        <label>
          Expiry
          <input
            type="date"
            value={value.expiry || ""}
            onChange={(e) => onChange({ expiry: e.target.value })}
          />
        </label>
      )}
      {!!filteredChoices.length && (
        <label>
          On hand
          <select
            aria-label="On hand"
            value=""
            onChange={(e) => {
              const code = e.target.value;
              if (code) {
                const picked = choices.find((l) => l.code === code);
                onChange({
                  [key]:
                    serial && value.serials && incoming
                      ? value.serials + ", " + code
                      : code,
                  expiry: picked?.expiry || "",
                });
              }
            }}
          >
            <option value="">Choose stock</option>
            {filteredChoices.map((l) => (
              <option key={l.code} value={l.code}>
                {l.code} · {l.qty}{" "}
                {l.expiry &&
                  (l.expiry < date() ? "Expired " : "Exp ") + l.expiry}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
function Labels({ i }) {
  const [copies, C] = useState<any>(1);
  const code = i.barcode || i.sku || "";
  const svgMarkup = React.useMemo(() => {
    if (!/^[ -~]{1,24}$/.test(code)) return "";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    JsBarcode(svg, code, {
      format: "CODE128",
      width: 2,
      height: 68,
      fontSize: 20,
      margin: 20,
      marginTop: 4,
      marginBottom: 4,
    });
    return svg.innerHTML;
  }, [code]);
  if (!/^[ -~]{1,24}$/.test(code))
    return <p>Set a barcode or SKU with 1–24 printable ASCII characters.</p>;
  const count = Number(copies);
  const label = (
    <div className="stockLabel">
      <b>{i.name}</b>
      <svg viewBox="0 0 220 96" dangerouslySetInnerHTML={{ __html: svgMarkup }} />
      <span>{money(i.price)}</span>
    </div>
  );
  return (
    <>
      <div className="row">
        <label>
          Copies
          <input
            type="number"
            min="1"
            max="240"
            value={copies}
            onChange={(e) => C(e.target.value === "" ? "" : +e.target.value)}
          />
        </label>
        <button
          className="primary"
          disabled={!Number.isInteger(count) || count < 1 || count > 240}
          onClick={() => window.print()}
        >
          <Printer /> Print labels
        </button>
      </div>
      <p>
        Code 128 · A4 · 3 across · 60 × 32 mm · Print at actual size without
        headers.
      </p>
      {label}
      {createPortal(
        <div className="labelSheet">
          <style>{"@media print { @page {size:A4;margin:10mm} }"}</style>
          {Array.from(
            { length: Math.min(240, Math.max(0, count || 0)) },
            (_, j) => (
              <div key={j}>{label}</div>
            ),
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
export function Tracking({ tab, db, apply, Table, csv }) {
  const goods = db.items.filter((i) => !i.service),
    sites = warehouses(db);
  const [v, V] = useState<any>({
    item: goods[0]?.id,
    site: "",
    mode: "Batch",
    qty: "",
    note: "",
  });
  const [query, Q] = useState(""),
    [alerts, A] = useState(false);
  const i = goods.find((i) => i.id === v.item) || goods[0];
  if (!i) return <article>Add a stocked product in Inventory first.</article>;
  const count = tab === "Stock count",
    labels = tab === "Labels";
  const update = (patch) => V({ ...v, item: i.id, ...patch });
  const reset = (patch) =>
    update({ batch: "", serials: "", expiry: "", qty: "", note: "", ...patch });
  const mode = i.tracking || (count ? "" : v.mode);
  const code = (mode === "Serial" ? v.serials : v.batch)?.trim();
  const before = i.tracking ? lotQty(i, v.site, code) : available(i, v.site);
  const remaining = unassigned(i, v.site);
  const delta = Math.round((Number(v.qty) - before) * 1000) / 1000;
  const heads = count
    ? [
        "Date",
        "Warehouse",
        "Product",
        "Code",
        "Book",
        "Count",
        "Variance",
        "Reference",
        "Reason",
      ]
    : [
        "Product",
        "Warehouse",
        "Tracking",
        "Code",
        "On hand",
        "Expiry",
        "Status",
      ];
  const limit = date(new Date(Date.now() + 30 * 86400000));
  const warehouse = (id) => sites.find((w) => w.id === id)?.name;
  const rows = count
    ? (db.distribution?.counts || []).map((c) => [
        c.date,
        warehouse(c.site),
        goods.find((g) => g.id === c.item)?.name,
        c.serials || c.batch,
        c.before,
        c.qty,
        c.delta,
        c.no,
        c.note,
      ])
    : goods.flatMap((g) =>
        (g.lots || []).map((l) => [
          g.name,
          warehouse(l.site),
          g.tracking,
          l.code,
          l.qty,
          l.expiry,
          !l.qty
            ? "Depleted"
            : !l.expiry
              ? "Active"
              : l.expiry < date()
                ? "Expired"
                : l.expiry <= limit
                  ? "Due within 30 days"
                  : "Active",
        ]),
      );
  const visible = rows.filter(
    (row) =>
      (!alerts || ["Expired", "Due within 30 days"].includes(row[6])) &&
      row.join(" ").toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <article>
        <div className="form">
          <label>
            Stock item
            <select
              value={i.id}
              onChange={(e) => reset({ item: e.target.value })}
            >
              {goods.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} · {g.sku}
                </option>
              ))}
            </select>
          </label>
          {!labels && (
            <label>
              Warehouse
              <select
                value={v.site}
                onChange={(e) => reset({ site: e.target.value })}
              >
                {sites.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!labels && !count && (
            <label>
              Tracking method
              <select
                disabled={!!i.tracking}
                value={mode}
                onChange={(e) => reset({ mode: e.target.value })}
              >
                <option>Batch</option>
                <option>Serial</option>
              </select>
            </label>
          )}
        </div>
        {labels ? (
          <Labels key={i.id} i={i} />
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (
                count &&
                delta &&
                !confirm(
                  "Post stock adjustment of " +
                    delta +
                    " " +
                    i.unit +
                    " for " +
                    i.name +
                    "?",
                )
              )
                return;
              if (
                !count &&
                !i.tracking &&
                !confirm(
                  "Enable permanent " +
                    mode +
                    " tracking for " +
                    i.name +
                    " across all warehouses?",
                )
              )
                return;
              apply(
                {
                  ...v,
                  mode,
                  type: count ? "count" : "track",
                  qty: Number(v.qty),
                  date: date(),
                  id: uid(),
                  time: Date.now(),
                },
                () => reset({}),
              );
            }}
          >
            <Tags
              item={i}
              mode={mode}
              value={v}
              site={v.site}
              incoming={!count}
              onChange={update}
            />
            <div className="form">
              <label>
                {count ? "Counted quantity" : "Assign quantity"}
                <input
                  type="number"
                  required
                  min="0"
                  max={count && mode === "Serial" ? 1 : undefined}
                  step={mode === "Serial" ? 1 : 0.001}
                  value={v.qty}
                  onChange={(e) => update({ qty: e.target.value })}
                />
              </label>
              {count && (
                <label>
                  Reason / count sheet
                  <input
                    required
                    value={v.note}
                    onChange={(e) => update({ note: e.target.value })}
                  />
                </label>
              )}
            </div>
            <p>
              {count
                ? "Book quantity " +
                  before +
                  " · Variance " +
                  (v.qty === "" ? "—" : delta) +
                  (i.tracking ? " · Count one code at a time" : "")
                : "Unassigned " +
                  remaining +
                  " " +
                  i.unit +
                  " · Assign existing stock without changing totals. Enter 0 to start tracking future receipts."}
            </p>
            <button className="primary">
              {count ? "Record count" : "Enable / assign stock"}
            </button>
          </form>
        )}
      </article>
      {!labels && (
        <article>
          <div className="row controls">
            <h3>{count ? "Count history" : "Batch and serial register"}</h3>
            <input
              placeholder="Search register"
              value={query}
              onChange={(e) => Q(e.target.value)}
            />
            {!count && (
              <button
                className={alerts ? "primary" : ""}
                onClick={() => A(!alerts)}
              >
                Expiry alerts
              </button>
            )}
            <button onClick={() => csv([heads, ...visible])}>
              <Download /> Export CSV
            </button>
          </div>
          <Table heads={heads} rows={visible} />
        </article>
      )}
    </>
  );
}
