import React, { useState, useEffect } from "react";
import { ShieldCheck } from "lucide-react";
export function NIC({ nic, d, mode, v, Form, saved, setup = false }: any) {
  const desk = (window as any).desk;
  const operation = mode === "E-way bill" && saved?.irn ? "E-way by IRN" : mode;
  const service = operation === "E-way bill" ? "EWB" : "IRP";
  const [environment, E] = useState("Test"),
    [info, S] = useState<any>(),
    [fields, F] = useState<any>({}),
    [busy, B] = useState(false),
    [notice, N] = useState("");
  const params = { environment, service };
  useEffect(() => {
    let active = true;
    S(null);
    N("");
    F({});
    desk("nicStatus", params)
      .then((r) => {
        if (active) S(r);
      })
      .catch((e) => {
        if (active) N(e.message);
      });
    return () => {
      active = false;
    };
  }, [environment, service]);
  async function run(method, extra = {}) {
    B(true);
    N("");
    try {
      const r = await desk(method, { ...params, ...extra });
      if (!r) return;
      if (method === "nicGenerate") {
        if (r.test)
          N(
            "Test response only · " +
              [r.irn, r.eway].filter(Boolean).join(" · "),
          );
        else nic.done(r);
      } else {
        S(r);
        F({});
      }
    } catch (e) {
      N(e.message);
      try {
        S(await desk("nicStatus", params));
      } catch {}
    } finally {
      B(false);
    }
  }
  const issued = operation.startsWith("E-way")
    ? saved?.eway
    : saved?.irn || (operation === "E-invoice + transport" && saved?.eway);
  return (
    <article style={{ marginBlock: 14, overflowWrap: "anywhere" }}>
      <h3>
        <ShieldCheck /> NIC Direct · {service}
      </h3>
      <fieldset disabled={busy} style={{ border: 0, padding: 0 }}>
        <div className="row controls">
          <select
            aria-label="NIC environment"
            value={environment}
            onChange={(e) => E(e.target.value)}
          >
            <option value="Test">Sandbox</option>
            <option value="Live">Live issuance</option>
          </select>
          <span>
            {info?.configured ? "Profile saved" : "Connection required"} ·{" "}
            {d.settings.gst}
          </span>
        </div>
        {info && (
          <details open={!info.configured}>
            <summary>NIC connection settings</summary>
            <p>
              Enter only NIC-issued HTTPS URLs and API credentials. Select the
              matching NIC encryption public key when saving. Credentials stay
              encrypted on this computer.
            </p>
            <Form
              v={fields}
              set={F}
              fields={[
                ["auth", "Authentication URL"],
                [
                  "generate",
                  service === "IRP" ? "Generate IRN URL" : "Generate EWB URL",
                ],
                ...(service === "IRP" ? [["byIrn", "E-way by IRN URL"]] : []),
                ["client", "Client ID"],
                [
                  "secret",
                  "Client secret",
                  "password",
                  { autoComplete: "new-password" },
                ],
                ["username", "API username"],
                [
                  "password",
                  "API password",
                  "password",
                  { autoComplete: "new-password" },
                ],
              ]}
            />
            <button type="button" onClick={() => run("nicSave", fields)}>
              Choose public key & save
            </button>
            {info.configured && (
              <button type="button" onClick={() => run("nicClear")}>
                Disconnect
              </button>
            )}
          </details>
        )}
        {info?.pending.map((r) => (
          <p key={r.ref}>
            Unresolved · {r.ref} · Check NIC before proceeding.{" "}
            <button
              type="button"
              onClick={() => run("nicRelease", { ref: r.ref })}
            >
              Confirm no issuance
            </button>
          </p>
        ))}
        {!setup && (
          <>
            <p>
              {environment === "Test"
                ? "Use synthetic data and NIC sandbox credentials. No sale will be posted."
                : "Live sends invoice details to NIC." +
                  (nic.sale ? " A successful IRN posts this sale." : "")}
            </p>
            <button
              type="button"
              className="primary"
              disabled={!info?.configured || !!issued}
              onClick={() =>
                run("nicGenerate", {
                  id: d.id,
                  no: d.no,
                  rev: nic.rev,
                  mode: operation,
                  sale: nic.sale,
                  fields: v,
                })
              }
            >
              {busy
                ? "Contacting NIC…"
                : issued
                  ? "Already recorded"
                  : (environment === "Test" ? "Test " : "Generate ") +
                    operation}
            </button>
          </>
        )}
      </fieldset>
      {notice && <p role="status">{notice}</p>}
    </article>
  );
}
