import React, { useState } from "react";
import Papa from "papaparse";
import { readSheet } from "read-excel-file/universal-single-thread";
import write from "write-excel-file/universal-single-thread";
import { Download, FileSpreadsheet } from "lucide-react";
import { preview, fields } from "./migration";
export function Migration({ db, save, Table, csv, flash }) {
  const [kind, K] = useState("items"),
    [p, P] = useState<any>(),
    [busy, B] = useState(false);
  const cols = fields[kind],
    inventory = kind === "items";
  function values(r) {
    return cols.map((k) =>
      ["price", "cost"].includes(k) ? (r[k] || 0) / 100 : String(r[k] ?? ""),
    );
  }
  async function download(template) {
    try {
      const data = [
        cols.map((value) => ({
          value,
          fontWeight: "bold",
          backgroundColor: "#DBEAFE",
        })),
        ...(template
          ? []
          : db[kind].map((r) => values(r).map((value) => ({ value })))),
      ];
      const blob = await write(data, {
        columns: cols.map(() => ({ width: 22 })),
      }).toBlob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = kind + (template ? "-template" : "") + ".xlsx";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      flash(e);
    }
  }
  async function load(file) {
    if (!file) return;
    P(null);
    B(true);
    try {
      if (file.size > 5000000) throw Error("Choose a file up to 5 MB");
      let grid;
      if (/\.xlsx$/i.test(file.name))
        grid = await readSheet(await file.arrayBuffer());
      else {
        const parsed = Papa.parse(await file.text(), { skipEmptyLines: false });
        if (parsed.errors.length) throw Error(parsed.errors[0].message);
        grid = parsed.data;
      }
      const gridRef = grid;
      P({ ...preview(db, kind, gridRef), grid: gridRef, name: file.name, rev: db.rev });
    } catch (e) {
      flash(e);
    } finally {
      B(false);
    }
  }
  function revalidate() {
    if (!p?.grid) return;
    try {
      P({ ...preview(db, kind, p.grid), grid: p.grid, name: p.name, rev: db.rev });
      flash("Preview re-validated against latest data");
    } catch (e) {
      flash(e);
    }
  }
  const hasOpeningStock =
    inventory && p?.records?.some((r) => Number(r.stock) > 0);
  return (
    <div className="finance till">
      <div className="tabs">
        {["items", "parties"].map((k) => (
          <button
            disabled={busy}
            key={k}
            className={kind === k ? "active" : ""}
            onClick={() => {
              K(k);
              P(null);
            }}
          >
            {k === "items" ? "Products & services" : "Customers & suppliers"}
          </button>
        ))}
      </div>
      <article>
        <h3>
          <FileSpreadsheet /> Excel migration
        </h3>
        <p>
          {inventory
            ? "Include name, SKU and price in rupees. Dates accept YYYY-MM-DD or DD/MM/YYYY. Warehouse names map to existing Warehouses."
            : "Include name and type (Customer, Supplier or Both). Credit limits are in rupees."}{" "}
          Format codes and phone numbers as text.
        </p>
        <div className="row controls">
          <button onClick={() => download(true)}>
            <Download />
            Excel template
          </button>
          <button onClick={() => download(false)}>
            Export {db[kind].length} {kind}
          </button>
        </div>
        <p>
          Import new records from the first sheet or a CSV. Maximum 10,000 rows
          and 5 MB. Review ignored columns. Existing records stay unchanged.
        </p>
        <input
          aria-label="Migration file"
          type="file"
          accept=".xlsx,.csv"
          disabled={busy}
          onChange={(e) => {
            load(e.target.files[0]);
            e.target.value = "";
          }}
        />
        {busy && <p>Reading workbook…</p>}
      </article>
      {p && (
        <article>
          <h3>
            {p.name} · {p.records.length} ready · {p.errors.length} errors
          </h3>
          {!!p.ignored.length && (
            <p>Ignored columns · {p.ignored.join(", ")}</p>
          )}
          {hasOpeningStock && (
            <p className="alert" role="status">
              Opening stock detected. After importing, post an opening balance
              journal in Accounts (Debit Inventory, Credit Opening reserves) so
              your ledger matches stock value.
            </p>
          )}
          {db.rev !== p.rev && (
            <div className="alert row" role="alert">
              <span>Company data changed while previewing. Re-validate before importing.</span>
              <button onClick={revalidate}>Re-validate</button>
            </div>
          )}
          {p.errors.length > 0 && (
            <>
              <button
                onClick={() =>
                  csv([["Row", "Error"], ...p.errors], "Migration-Errors-" + kind)
                }
              >
                Export errors
              </button>
              <Table heads={["Row", "Error"]} rows={p.errors} />
            </>
          )}
          {p.records.length > 0 && (
            <button
              className="primary"
              disabled={busy || db.rev !== p.rev}
              onClick={() => {
                if (
                  confirm(
                    "Add " +
                      p.records.length +
                      " valid " +
                      kind +
                      (p.errors.length ? ` (skipping ${p.errors.length} error rows)?` : "?"),
                  )
                ) {
                  B(true);
                  save(
                    { ...db, [kind]: [...db[kind], ...p.records] },
                    inventory ? "Inventory" : "Party",
                    () => P(null),
                  );
                  B(false);
                }
              }}
            >
              {p.errors.length
                ? `Import ${p.records.length} valid ${kind} only`
                : `Import ${p.records.length} ${p.records.length === 1 ? (inventory ? "item" : "party") : kind}`}
            </button>
          )}
          <p>Preview valid rows</p>
          <Table heads={cols} rows={p.records.slice(0, 100).map(values)} />
        </article>
      )}
    </div>
  );
}
