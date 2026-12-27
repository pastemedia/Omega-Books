const fs = require("fs"),
  path = require("path"),
  crypto = require("crypto");
const { generate, profile, payload } = require("./nic.cjs");
const {
  nicCandidate,
  guardShift,
  guardTable,
  voucher,
  kitchenChanges,
} = require("./logic.cjs");
function install({
  issue = generate,
  db,
  store,
  dialog,
  w,
  storage,
  root,
  log,
  transaction,
  daily,
}) {
  db.exec(
    "create table if not exists nic_requests(company text,ref text,number text,draft integer,result text,primary key(company,ref));CREATE INDEX IF NOT EXISTS pending_drafts ON nic_requests(company,number) WHERE draft=1 AND result IS NULL",
  );
  if (
    !db
      .prepare("pragma table_info(nic_requests)")
      .all()
      .some((c) => c.name === "created_at")
  )
    db.exec("alter table nic_requests add column created_at text");
  const pending = (company) =>
    db
      .prepare(
        "select ref,number,draft,created_at from nic_requests where company=? and result is null",
      )
      .all(company);
  return async function run(company, user, books, m, a) {
    const gstin = books.settings.gst?.trim().toUpperCase();
    if (!gstin) throw Error("Save your company GSTIN first");
    const { service, environment } = a;
    if (
      !["IRP", "EWB"].includes(service) ||
      !["Test", "Live"].includes(environment)
    )
      throw Error("Choose NIC profile");
    const file = path.join(
      root,
      "nic-" +
        crypto
          .createHash("sha256")
          .update(JSON.stringify([company, gstin, service, environment]))
          .digest("hex"),
    );
    const savedConfig = () => {
      if (!fs.existsSync(file)) return null;
      try {
        return JSON.parse(storage.decryptString(fs.readFileSync(file)));
      } catch {
        return null;
      }
    };
    const status = () => {
      const cfg = savedConfig();
      return {
        configured: fs.existsSync(file),
        pending: pending(company),
        ...(cfg
          ? {
              config: {
                client: cfg.client || "",
                username: cfg.username || "",
                auth: cfg.auth || "",
                generate: cfg.generate || "",
                byIrn: cfg.byIrn || "",
              },
            }
          : {}),
      };
    };
    const confirm = (message, detail) =>
      dialog.showMessageBoxSync(w, {
        type: "warning",
        message,
        detail,
        buttons: ["Cancel", "Confirm"],
        defaultId: 0,
        cancelId: 0,
      }) === 1;
    if (m === "nicStatus") return status();
    if (m === "nicClear") {
      if (
        confirm(
          "Disconnect NIC profile?",
          gstin + " · " + environment + " · " + service,
        )
      )
        fs.rmSync(file, { force: true });
      return status();
    }
    if (m === "nicRelease") {
      const row = pending(company).find((r) => r.ref === a.ref);
      if (
        !row ||
        !confirm(
          "Have you verified that NIC issued nothing for " + row.number + "?",
          "Check the NIC portal first. Releasing a request already issued by NIC risks duplicate billing. This does not cancel an issued document.",
        )
      )
        return status();
      transaction(() => {
        db.prepare(
          "delete from nic_requests where company=? and ref=? and result is null",
        ).run(company, row.ref);
        log("Owner confirmed no NIC issue · " + row.ref);
      });
      return status();
    }
    if (m === "nicReconcile") {
      const row = pending(company).find((r) => r.ref === a.ref);
      if (!row) throw Error("Pending NIC request not found");
      const irn = String(a.irn || "").trim();
      const eway = String(a.eway || "").trim();
      const isEwb = row.ref.endsWith("/EWB");
      if (isEwb && !/^\d{12}$/.test(eway))
        throw Error("Enter the 12-digit e-way bill number issued by NIC");
      if (!isEwb && !/^[a-f0-9]{64}$/i.test(irn))
        throw Error("Enter the 64-character IRN issued by NIC");
      if (eway && !/^\d{12}$/.test(eway))
        throw Error("Enter a valid 12-digit e-way bill number");
      if (
        !confirm(
          "Record issued NIC reference for " + row.number + "?",
          "This marks " +
            row.ref +
            " as reconciled with " +
            (isEwb ? "E-way bill " + eway : "IRN " + irn.slice(0, 12) + "…") +
            ".",
        )
      )
        return status();
      const result = {
        ...(irn ? { irn } : {}),
        ...(eway ? { eway } : {}),
        ...(a.ack ? { ack: String(a.ack).trim() } : {}),
        reconciled: true,
      };
      let next = books;
      const existingDoc = books.docs.find((i) => i.no === row.number && i.kind === "Sale");
      if (!existingDoc && row.draft && a.sale) {
        next = nicCandidate(books, a.sale);
        voucher(next.docs[0]);
      }
      const targetDoc =
        existingDoc ||
        next.docs.find((i) => i.no === row.number && i.kind === "Sale");
      let state = books;
      if (targetDoc) {
        const existingRef = next.finance?.portal?.[targetDoc.id] || {};
        state = {
          ...next,
          rev: books.rev + 1,
          finance: {
            accounts: [],
            entries: [],
            reviews: {},
            lock: "",
            ...next.finance,
            portal: {
              ...next.finance?.portal,
              [targetDoc.id]: {
                ...existingRef,
                ...(irn ? { irn } : {}),
                ...(eway ? { eway } : {}),
                ...(a.ack ? { ack: String(a.ack).trim() } : {}),
                user,
                now: Date.now(),
                nic: true,
              },
            },
          },
        };
      }
      transaction(() => {
        db.prepare(
          "update nic_requests set result=? where company=? and ref=? and result is null",
        ).run(JSON.stringify(result), company, row.ref);
        if (targetDoc) store.write(company, books, state);
        log("Owner reconciled NIC issue · " + row.ref + " · " + (irn || eway));
      });
      return { ...status(), ...(targetDoc ? { data: state } : {}) };
    }
    if (
      !storage.isEncryptionAvailable() ||
      storage.getSelectedStorageBackend?.() === "basic_text"
    )
      throw Error("Secure OS credential storage unavailable");
    if (m === "nicSave") {
      const prior = savedConfig();
      const merged = {
        ...a,
        password: a.password?.trim() ? a.password : prior?.password || "",
        secret: a.secret?.trim() ? a.secret : prior?.secret || "",
      };
      // Validate URLs and fields BEFORE opening PEM file dialog.
      profile(merged, true);
      let key = prior?.key && a.keepKey ? prior.key : "";
      if (!key) {
        const keyfile = dialog.showOpenDialogSync(w, {
          title: "Select NIC encryption public key in PEM format",
          properties: ["openFile"],
          filters: [
            { name: "NIC public key", extensions: ["pem", "cer", "crt", "txt"] },
          ],
        })?.[0];
        if (!keyfile) return status();
        key = fs.readFileSync(keyfile, "utf8");
        if (
          !/-----BEGIN (RSA PUBLIC KEY|PUBLIC KEY|CERTIFICATE)-----/.test(key) ||
          key.includes("PRIVATE KEY")
        )
          throw Error("Use a NIC encryption public key or certificate");
      }
      const config = profile({ ...merged, key, gstin });
      const encrypted = storage.encryptString(JSON.stringify(config));
      const tmp = file + "." + crypto.randomUUID();
      fs.writeFileSync(tmp, encrypted, { mode: 0o600, flag: "wx" });
      fs.renameSync(tmp, file);
      log("Connected NIC profile · " + service + " · " + environment);
      return status();
    }
    if (m !== "nicGenerate" || !fs.existsSync(file))
      throw Error("Configure NIC credentials first");
    const c = profile(JSON.parse(storage.decryptString(fs.readFileSync(file))));
    if (
      c.gstin !== gstin ||
      c.service !== service ||
      c.environment !== environment ||
      books.rev !== a.rev
    )
      throw Error("Company changed. Reopen the invoice.");
    const live = environment === "Live",
      draft = !!a.sale;
    let next = books;
    if (draft) {
      if (!a.mode.startsWith("E-invoice") || a.sale.kind !== "Sale")
        throw Error("Prepare a sale first");
      guardShift(books, user, "Sale");
      guardTable(books, a.sale);
      if (a.sale.sent?.length && kitchenChanges(a.sale).length)
        throw Error("Send kitchen changes before checkout");
      next = nicCandidate(books, a.sale);
      voucher(next.docs[0]);
    }
    const d = draft
      ? next.docs[0]
      : books.docs.find((i) => i.id === a.id && i.kind === "Sale");
    if (!d || d.no !== a.no || d.settings.gst.trim().toUpperCase() !== gstin)
      throw Error("Invoice number or registration changed");
    const existing = books.finance?.portal?.[d.id] || {};
    const data = payload(d, a.fields, a.mode, existing);
    const ref = [gstin, d.no, a.mode.startsWith("E-way") ? "EWB" : "IRN"].join(
      "/",
    );
    if (live) {
      const history = db
        .prepare(
          "select ref,result from nic_requests where company=? and ref in (?,?)",
        )
        .all(company, gstin + "/" + d.no + "/EWB", gstin + "/" + d.no + "/IRN");
      for (const previous of history) {
        if (previous.ref === ref || !previous.result)
          throw Error(
            "NIC request already sent. Check the portal and recorded references.",
          );
        const prior = JSON.parse(previous.result);
        if (
          (prior.eway && a.mode !== "E-invoice") ||
          (prior.irn && prior.irn !== existing.irn)
        )
          throw Error("Reconcile prior NIC issuance before continuing");
      }
    }
    if (
      !confirm(
        environment + " NIC · " + a.mode + " · " + d.no,
        gstin +
          " → " +
          (d.person?.gst || "Consumer") +
          " · ₹" +
          (d.total / 100).toFixed(2) +
          "\n" +
          (draft && live
            ? "Success will post the sale and update inventory. "
            : "") +
          (live
            ? "This sends a real issuance request."
            : "Test data only. No books will change.") +
          "\n" +
          (a.mode === "E-way by IRN" ? c.byIrn : c.generate),
      )
    )
      return null;
    if (live) daily();
    let sent = false;
    try {
      const result = await issue(c, gstin, a.mode, data, () => {
        if (!live) return;
        transaction(() => {
          db.prepare(
            "insert into nic_requests(company,ref,number,draft,result,created_at) values(?,?,?,?,null,?)",
          ).run(company, ref, d.no, +draft, new Date().toISOString());
          log("NIC request · " + ref);
        });
        sent = true;
      });
      if (!live) return { test: true, irn: result.irn, eway: result.eway };
      if (a.mode === "E-invoice + transport" && !result.eway)
        result.remarks =
          "IRN only. Check NIC for e-way status before requesting transport. " +
          (result.remarks || "");
      const record = {
        ...existing,
        ...Object.fromEntries(Object.entries(result).filter(([, v]) => !!v)),
        user,
        now: Date.now(),
        nic: true,
      };
      const state = {
        ...next,
        rev: books.rev + 1,
        finance: {
          accounts: [],
          entries: [],
          reviews: {},
          lock: "",
          ...next.finance,
          portal: { ...next.finance?.portal, [d.id]: record },
        },
      };
      transaction(() => {
        db.prepare(
          "update nic_requests set result=? where company=? and ref=?",
        ).run(JSON.stringify(result), company, ref);
        store.write(company, books, state);
        log("NIC issued · " + ref + " · " + (result.irn || result.eway));
      });
      return {
        data: state,
        irn: record.irn,
        eway: record.eway,
        warning: result.remarks,
      };
    } catch (e) {
      if (sent && e.rejected)
        transaction(() => {
          db.prepare("delete from nic_requests where company=? and ref=?").run(
            company,
            ref,
          );
          log("NIC rejected · " + ref);
        });
      if (sent && !e.rejected)
        throw Error(
          "NIC outcome unknown for " +
            d.no +
            ". Do not retry. Check the NIC portal.",
        );
      throw e;
    }
  };
}
module.exports = install;
