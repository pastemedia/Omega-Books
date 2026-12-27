import React, { useState, useEffect } from "react";
import { ShieldCheck } from "lucide-react";
export function NIC({ nic, d, mode, v, Form, saved, setup = false }: any) {
  const desk = (window as any).desk;
  const operation = mode === "E-way bill" && saved?.irn ? "E-way by IRN" : mode;
  const service = operation === "E-way bill" ? "EWB" : "IRP";
  const storageKey = "nicEnv:" + (d?.settings?.gst || "default");
  const [environment, setEnv] = useState(
      () => localStorage.getItem(storageKey) || "Test",
    ),
    [info, S] = useState<any>(),
    [fields, F] = useState<any>({}),
    [rec, setRec] = useState<Record<string, any>>({}),
    [busy, B] = useState(false),
    [notice, N] = useState(""),
    [noticeErr, setNoticeErr] = useState(false);
  const E = (next) => {
    setEnv(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {}
  };
  const params = { environment, service };
  useEffect(() => {
    let active = true;
    S(null);
    N("");
    setNoticeErr(false);
    desk("nicStatus", params)
      .then((r) => {
        if (!active) return;
        S(r);
        if (r?.config) F({ ...r.config, keepKey: true });
        else F({});
      })
      .catch((e) => {
        if (active) {
          N(e.message);
          setNoticeErr(true);
        }
      });
    return () => {
      active = false;
    };
  }, [environment, service]);
  async function run(method, extra = {}) {
    B(true);
    N("");
    setNoticeErr(false);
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
        if (method === "nicReconcile" && r.data && nic?.done) {
          nic.done({ data: r.data, warning: "NIC request reconciled." });
        } else if (method === "nicSave" && r.config) {
          F({ ...r.config, keepKey: true });
          N("NIC profile saved.");
        } else if (method === "nicClear") {
          F({});
        }
      }
    } catch (e) {
      N(e.message);
      setNoticeErr(true);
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
          <span className={environment === "Live" ? "lowStock" : ""}>
            {environment === "Live" ? "LIVE" : "SANDBOX"} ·{" "}
            {info?.configured ? "Profile saved" : "Connection required"} ·{" "}
            {d.settings.gst}
          </span>
        </div>
        {info && (
          <details open={!info.configured}>
            <summary>NIC connection settings</summary>
            <p>
              Enter only NIC-issued HTTPS URLs and API credentials. Leave
              secrets blank to keep saved values when updating URLs. Credentials
              stay encrypted on this computer.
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
                  info.configured ? "Client secret (blank = keep saved)" : "Client secret",
                  "password",
                  { autoComplete: "new-password" },
                ],
                ["username", "API username"],
                [
                  "password",
                  info.configured ? "API password (blank = keep saved)" : "API password",
                  "password",
                  { autoComplete: "new-password" },
                ],
              ]}
            />
            <div className="tabs">
              {info.configured && (
                <button
                  type="button"
                  onClick={() => run("nicSave", { ...fields, keepKey: true })}
                >
                  Save settings (keep key)
                </button>
              )}
              <button
                type="button"
                onClick={() => run("nicSave", { ...fields, keepKey: false })}
              >
                Choose public key & save
              </button>
              {info.configured && (
                <button type="button" onClick={() => run("nicClear")}>
                  Disconnect
                </button>
              )}
            </div>
          </details>
        )}
        {info?.pending.map((r) => {
          const isEwb = r.ref.endsWith("/EWB");
          const cur = rec[r.ref] || {};
          return (
            <div key={r.ref} className="alert">
              <p style={{ marginTop: 0 }}>
                <b>Unresolved · {r.ref}</b>
                {r.created_at ? ` · ${new Date(r.created_at).toLocaleString()}` : ""}
                {r.draft ? " · Blocks POS checkout for " + r.number : ""}
                <br />
                Check the NIC portal before proceeding.
              </p>
              <div className="row" style={{ flexWrap: "wrap" }}>
                <input
                  aria-label={isEwb ? "Issued E-way bill number" : "Issued IRN"}
                  placeholder={
                    isEwb
                      ? "12-digit EWB if issued"
                      : "64-char IRN if issued"
                  }
                  value={isEwb ? cur.eway || "" : cur.irn || ""}
                  onChange={(e) =>
                    setRec({
                      ...rec,
                      [r.ref]: {
                        ...cur,
                        [isEwb ? "eway" : "irn"]: e.target.value,
                      },
                    })
                  }
                  style={{ flex: 1, minWidth: 220 }}
                />
                <button
                  type="button"
                  onClick={() =>
                    run("nicReconcile", {
                      ref: r.ref,
                      irn: cur.irn || "",
                      eway: cur.eway || "",
                      sale: nic?.sale,
                    })
                  }
                >
                  Record issued reference
                </button>
                <button
                  type="button"
                  onClick={() => run("nicRelease", { ref: r.ref })}
                >
                  Confirm no issuance
                </button>
              </div>
            </div>
          );
        })}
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
      {notice && (
        <p role={noticeErr ? "alert" : "status"} className={noticeErr ? "alert" : ""}>
          {notice}
        </p>
      )}
    </article>
  );
}
