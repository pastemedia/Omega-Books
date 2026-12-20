import { NIC } from "./nic-ui";
import React, { useState, useMemo } from "react";
import { gstr1, supplyJSON } from "./gst-export";
import { money, date } from "./model";
import { Download } from "lucide-react";
function Export({ file, json }) {
  const [checked, C] = useState(false);
  const content = JSON.stringify(json, null, 2);
  React.useEffect(() => C(false), [content]);
  if (!json) return null;
  return (
    <>
      <details>
        <summary>Inspect JSON draft</summary>
        <pre style={{ maxHeight: 260, overflow: "auto" }}>{content}</pre>
      </details>
      <p>
        Offline draft · Validate in the current official utility. No submission,
        IRN, e-way number or filing acknowledgement is generated.
      </p>
      <label
        style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
          marginBlock: 12,
        }}
      >
        <input
          style={{ width: 16, height: 16, margin: 0 }}
          type="checkbox"
          checked={checked}
          onChange={(e) => C(e.target.checked)}
        />{" "}
        I reviewed the source records and scope
      </label>
      <button
        type="button"
        className="primary"
        disabled={!checked}
        onClick={() => {
          const a = document.createElement("a");
          a.download = file.replace(/[^a-z0-9_-]/gi, "-") + ".json";
          a.href = URL.createObjectURL(
            new Blob([content], { type: "application/json" }),
          );
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        }}
      >
        <Download />
        Export JSON
      </button>
    </>
  );
}
export function Supply({
  nic,
  saved,
  d,
  Form,
  initial = "E-invoice",
  draft = false,
}: any) {
  const [mode, T] = useState(initial);
  const [v, V] = useState<any>({
    fromAddress: d.settings.address || "",
    toAddress: d.person?.address || "",
    vehicleType: "R",
  });
  let json, error;
  try {
    json = supplyJSON(
      d,
      v,
      mode === "E-way bill" && saved?.irn ? "E-invoice + transport" : mode,
    );
  } catch (e) {
    error = e.message;
  }
  return (
    <>
      <h3>
        {d.no} · {d.date} · {money(d.total)}
      </h3>
      {draft && (
        <p>
          Unposted preview. This number is provisional and is not reserved.
          Confirm the final number and amounts before external registration.
        </p>
      )}
      <div className="tabs">
        {["E-invoice", "E-way bill", "E-invoice + transport"]
          .filter((t) => !(draft && t === "E-way bill"))
          .map((t) => (
            <button
              key={t}
              type="button"
              className={mode === t ? "active" : ""}
              onClick={() => T(t)}
            >
              {t}
            </button>
          ))}
      </div>
      <p>
        Regular domestic supply only · Direct dispatch to the billing address.
        Transport supports road vehicles. Use the IRP route where e-invoicing
        applies.
      </p>
      <Form
        v={v}
        set={V}
        fields={[
          ["fromAddress", "Dispatch address"],
          ["fromCity", "Dispatch city"],
          ["fromPin", "Dispatch PIN"],
          ...(!d.person?.name ? [["buyerName", "Buyer name"]] : []),
          ["toAddress", "Delivery address"],
          ["toCity", "Delivery city"],
          ["toPin", "Delivery PIN"],
          ...(mode === "E-invoice"
            ? []
            : [
                ["distance", "Distance · km"],
                ["vehicle", "Vehicle number"],
                [
                  "vehicleType",
                  "Vehicle type",
                  [
                    ["R", "Regular"],
                    ["O", "Over dimensional"],
                  ],
                ],
              ]),
        ]}
      />
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          {nic && (
            <NIC
              key={mode}
              nic={nic}
              d={d}
              saved={saved}
              mode={mode}
              v={v}
              Form={Form}
            />
          )}
          {!(mode === "E-way bill" && saved?.irn) && (
            <Export file={mode + "-" + d.no} json={json} />
          )}
        </>
      )}
    </>
  );
}
export function Portal({ direct, nic, db, Form, Table, apply, owner, csv }) {
  const [month, M] = useState(date().slice(0, 7)),
    [id, I] = useState(""),
    [refs, R] = useState<any>({});
  const [format, setFormat] = useState("GST3.2.4"),
    [choices, choose] = useState({}),
    [selected, select] = useState("");
  const report = useMemo(
    () => gstr1(db, month, format, choices),
    [db, month, format, choices],
  );
  const sources = db.docs.filter(
    (d) =>
      ["Sale", "Sales return"].includes(d.kind) && d.date.slice(0, 7) === month,
  );
  const current = choices[selected] || {};
  function classify(entry) {
    const next = { ...choices };
    if (!entry.kind) delete next[selected];
    else next[selected] = entry;
    choose(next);
  }
  const invoices = db.docs.filter(
    (d) => d.kind === "Sale" && d.date.slice(0, 7) === month,
  );
  const d = invoices.find((i) => i.id === id),
    saved = db.finance?.portal?.[id];
  return (
    <>
      <h3>
        {direct
          ? "NIC Direct · E-invoices and e-way bills"
          : "GST JSON exports"}
      </h3>
      {direct && !nic && (
        <p>
          Direct generation requires the desktop app and a non-demo company
          owner account.
        </p>
      )}
      <label>
        Full reporting month{" "}
        <input
          type="month"
          value={month}
          onChange={(e) => {
            M(e.target.value);
            choose({});
            select("");
            I("");
            R({});
          }}
        />
      </label>
      <p>
        This month overrides the report dates above. Choose a sale for transport
        or IRP details.
      </p>
      <select
        aria-label="Export document"
        value={id}
        onChange={(e) => {
          I(e.target.value);
          R({});
        }}
      >
        <option value="">
          {direct
            ? "Connection settings · Choose a sale to generate"
            : "GSTR-1 · Entire month"}
        </option>
        {invoices.map((d) => (
          <option key={d.id} value={d.id}>
            {d.no} · {d.person?.name || "Consumer"} · {money(d.total)}
          </option>
        ))}
      </select>
      {direct && !d ? (
        nic && (
          <>
            <NIC nic={nic} d={db} Form={Form} mode="E-invoice" setup />
            <NIC nic={nic} d={db} Form={Form} mode="E-way bill" setup />
          </>
        )
      ) : d ? (
        <>
          <Supply
            nic={nic}
            saved={saved}
            key={id}
            d={d}
            Form={Form}
            initial={d.person?.gst ? "E-invoice" : "E-way bill"}
          />
          <h3>External references</h3>
          <p>
            {saved?.nic
              ? "NIC response · " +
                [
                  saved.ack,
                  saved.ackDate,
                  saved.validTill && "Valid until " + saved.validTill,
                  saved.remarks,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "Manually recorded from the portal. Verify authenticity separately."}
          </p>
          {saved && (
            <p style={{ overflowWrap: "anywhere" }}>
              {saved.irn && "IRN " + saved.irn + " · "}
              {saved.eway && "EWB " + saved.eway + " · "}
              {saved.user}
            </p>
          )}
          {owner && (
            <>
              <Form
                v={refs}
                set={R}
                fields={[
                  ["irn", "External IRN"],
                  ["eway", "E-way bill number"],
                ]}
              />
              <button
                onClick={async () => {
                  if (await apply({ type: "portal", id, ...refs })) R({});
                }}
              >
                Record references
              </button>
            </>
          )}
        </>
      ) : (
        <>
          <label>
            GSTR-1 format
            <select
              aria-label="GSTR-1 format"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              <option>GST3.2.4</option>
              <option value="legacy">Previous Omega format</option>
            </select>
          </label>
          {format === "GST3.2.4" && (
            <>
              <p>
                Reference format · The hash field is a placeholder. Validate
                with the current GST utility before upload.
              </p>
              <details>
                <summary>
                  Nil, exempt, non-GST and e-commerce supplies ·{" "}
                  {Object.keys(choices).length} classified
                </summary>
                <p>
                  Selections apply to whole documents for this export session.
                  Review mixed supplies separately. Operator totals supplement
                  sales already included.
                </p>
                <select
                  aria-label="Classify document"
                  value={selected}
                  onChange={(e) => select(e.target.value)}
                >
                  <option value="">Select document</option>
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.no} · {money(s.total)} {choices[s.id]?.kind}
                    </option>
                  ))}
                </select>
                {selected && (
                  <Form
                    v={current}
                    set={classify}
                    fields={[
                      [
                        "kind",
                        "Supply category",
                        [
                          ["", "Standard"],
                          ["nil_amt", "Nil rated"],
                          ["expt_amt", "Exempt"],
                          ["ngsup_amt", "Non-GST"],
                          ["operator", "E-commerce operator · TCS"],
                        ],
                      ],
                      ...(current.kind === "operator"
                        ? [["etin", "Operator GSTIN"]]
                        : []),
                    ]}
                  />
                )}
              </details>
            </>
          )}
          <p>
            Taxable domestic B2B, B2CS, B2CL and registered credit notes · HSN
            and invoice series included. Check other document series,
            cancellations, advances, amendments, e-commerce, exports, special
            supplies and IRP auto-population separately before uploading.
          </p>
          <h3>
            {month} · {report.rows.length} valid documents ·{" "}
            {report.issues.length} blocking issues
          </h3>
          <div className="row controls">
            {["Taxable", "GST", "Invoice value"].map((title, i) => (
              <b key={title}>
                {title} ·{" "}
                {money(report.rows.reduce((sum, r) => sum + r[i + 3], 0))}
              </b>
            ))}
          </div>
          {Object.values(db.finance?.portal || {}).length > 0 &&
            invoices.some((i) => db.finance?.portal?.[i.id]?.irn) && (
              <p role="alert">
                This month includes recorded IRNs. Reconcile auto-populated
                invoices before upload to avoid duplication.
              </p>
            )}
          {report.issues.length ? (
            <>
              <button
                onClick={() => csv([["Document", "Issue"], ...report.issues])}
              >
                Download issues
              </button>
              <Table heads={["Document", "Issue"]} rows={report.issues} />
            </>
          ) : (
            <Export
              file={"GSTR1-" + report.json.gstin + "-" + month}
              json={report.json}
            />
          )}
          <Table
            heads={["Document", "Section", "State", "Taxable", "GST", "Total"]}
            rows={report.rows.map((r) => [
              ...r.slice(0, 3),
              ...r.slice(3).map((n) => money(n)),
            ])}
          />
        </>
      )}
    </>
  );
}
