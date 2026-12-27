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
    fromCity: d.settings.city || "",
    fromPin: d.settings.pin || "",
    toAddress: d.person?.address || "",
    toCity: d.person?.city || "",
    toPin: d.person?.pin || "",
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
        applies. (Tip: Save City & PIN in Settings / Parties to pre-fill.)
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
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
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
      {!error && !(mode === "E-way bill" && saved?.irn) && (
        <Export file={mode + "-" + d.no} json={json} />
      )}
    </>
  );
}
export function Portal({ direct, nic, db, Form, Table, apply, owner, csv }) {
  const [month, M] = useState(date().slice(0, 7)),
    [id, I] = useState(""),
    [refs, R] = useState<any>({});
  const [format, setFormat] = useState("GST3.2.4"),
    [selected, select] = useState(""),
    [excludeFlagged, setExclude] = useState(false),
    [fixDoc, setFixDoc] = useState<any>(null);
  const choices = db.finance?.gstClassifications || {};
  const report = useMemo(
    () => gstr1(db, month, format, {}, excludeFlagged),
    [db, month, format, excludeFlagged],
  );
  const sources = db.docs.filter(
    (d) =>
      ["Sale", "Sales return"].includes(d.kind) && d.date.slice(0, 7) === month,
  );
  const current = choices[selected] || {};
  const [draftClass, setDraftClass] = useState<any>(null);
  const classForm = draftClass?.id === selected ? draftClass : current;
  async function saveClass(entry) {
    setDraftClass({ id: selected, ...entry });
    if (entry.kind === "operator" && !/^[A-Z0-9]{15}$/i.test(entry.etin || ""))
      return;
    if (await apply({ type: "gstClassify", id: selected, kind: entry.kind || "", etin: entry.etin || "" }))
      setDraftClass(null);
  }
  const invoices = db.docs.filter(
    (d) => d.kind === "Sale" && d.date.slice(0, 7) === month,
  );
  const d = invoices.find((i) => i.id === id),
    saved = db.finance?.portal?.[id];
  const classLabel = {
    nil_amt: "Nil rated",
    expt_amt: "Exempt",
    ngsup_amt: "Non-GST",
    operator: "E-commerce",
  };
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
            select("");
            setDraftClass(null);
            I("");
            R({});
            setFixDoc(null);
          }}
        />
      </label>
      <p>
        This month overrides the report dates above. Choose a sale for transport
        or IRP details. (B2B credit notes are included in GSTR-1 CDNR; e-invoice
        generation supports sales invoices only.)
      </p>
      <select
        aria-label="Export document"
        value={id}
        onChange={(e) => {
          const nextId = e.target.value;
          I(nextId);
          const nextSaved = db.finance?.portal?.[nextId];
          R(nextSaved && !nextSaved.nic ? { irn: nextSaved.irn || "", eway: nextSaved.eway || "" } : {});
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
              <div className="tabs">
                <button
                  onClick={async () => {
                    if (await apply({ type: "portal", id, ...refs })) R({});
                  }}
                >
                  Record references
                </button>
                {saved && !saved.nic && (
                  <button
                    onClick={async () => {
                      if (
                        confirm("Clear manually recorded IRN / E-way references?") &&
                        (await apply({ type: "portal", id, clear: true }))
                      )
                        R({});
                    }}
                  >
                    Clear manual reference
                  </button>
                )}
              </div>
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
                  {Object.keys(choices).length} classified (saved)
                </summary>
                <p>
                  Selections apply to whole documents and are saved with company
                  records. Review mixed supplies separately. Operator totals
                  supplement sales already included.
                </p>
                <select
                  aria-label="Classify document"
                  value={selected}
                  onChange={(e) => {
                    select(e.target.value);
                    setDraftClass(null);
                  }}
                >
                  <option value="">Select document</option>
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.no} · {money(s.total)}{" "}
                      {choices[s.id]?.kind ? "· " + (classLabel[choices[s.id].kind] || choices[s.id].kind) : ""}
                    </option>
                  ))}
                </select>
                {selected && (
                  <Form
                    v={classForm}
                    set={saveClass}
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
                      ...(classForm.kind === "operator"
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
          {fixDoc && (
            <article className="journalEditor">
              <div className="row">
                <h4>Fix GST metadata · {fixDoc.no}</h4>
                <button type="button" onClick={() => setFixDoc(null)}>
                  Cancel
                </button>
              </div>
              <p>
                Updates compliance metadata (GSTIN / HSN / UQC unit) for GSTR-1
                export without altering posted invoice amounts or taxes.
              </p>
              <label>
                Buyer GSTIN (blank = consumer)
                <input
                  value={fixDoc.gst}
                  onChange={(e) => setFixDoc({ ...fixDoc, gst: e.target.value })}
                />
              </label>
              {fixDoc.lines.map((l, idx) => (
                <div className="form" key={idx}>
                  <label>
                    {l.name} · HSN / SAC
                    <input
                      value={l.hsn}
                      onChange={(e) =>
                        setFixDoc({
                          ...fixDoc,
                          lines: fixDoc.lines.map((x, j) =>
                            j === idx ? { ...x, hsn: e.target.value } : x,
                          ),
                        })
                      }
                    />
                  </label>
                  <label>
                    {l.name} · UQC Unit
                    <input
                      value={l.unit}
                      onChange={(e) =>
                        setFixDoc({
                          ...fixDoc,
                          lines: fixDoc.lines.map((x, j) =>
                            j === idx ? { ...x, unit: e.target.value } : x,
                          ),
                        })
                      }
                    />
                  </label>
                </div>
              ))}
              <button
                className="primary"
                onClick={async () => {
                  if (
                    await apply({
                      type: "gstFix",
                      id: fixDoc.id,
                      gst: fixDoc.gst,
                      lineFixes: fixDoc.lines.map((l, index) => ({
                        index,
                        hsn: l.hsn,
                        unit: l.unit,
                      })),
                    })
                  )
                    setFixDoc(null);
                }}
              >
                Save GST metadata
              </button>
            </article>
          )}
          {report.issues.length ? (
            <>
              <div className="tabs">
                <button
                  onClick={() =>
                    csv([["Document", "Issue"], ...report.issues], "GST-Issues-" + month)
                  }
                >
                  Download issues
                </button>
                <label className="row" style={{ gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={excludeFlagged}
                    onChange={(e) => setExclude(e.target.checked)}
                  />
                  Export valid invoices only (exclude flagged)
                </label>
              </div>
              <Table
                heads={["Document", "Issue"]}
                rows={report.issues}
                click={(idx) => {
                  const [docNo] = report.issues[idx];
                  const docId = report.issueDocs?.[docNo];
                  const target = docId && db.docs.find((x) => x.id === docId);
                  if (target && owner) {
                    const prevFix = db.finance?.gstFixes?.[target.id];
                    setFixDoc({
                      id: target.id,
                      no: target.no,
                      gst: prevFix?.gst ?? target.person?.gst ?? "",
                      lines: target.lines.map((l, i) => {
                        const lf = prevFix?.lineFixes?.find((x) => x.index === i);
                        return {
                          name: l.name,
                          hsn: lf?.hsn ?? l.hsn ?? "",
                          unit: lf?.unit ?? l.unit ?? "",
                        };
                      }),
                    });
                  }
                }}
              />
              {excludeFlagged && report.json && (
                <Export
                  file={"GSTR1-Partial-" + report.json.gstin + "-" + month}
                  json={report.json}
                />
              )}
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
