// NIC IRP auth v1.04 and EWB auth v1.03 use separate wire formats.
const crypto = require("node:crypto");
const { supplyJSON } = require("./logic.cjs");
const b64 = (value) => Buffer.from(value).toString("base64");
function aes(key, bytes, encrypt = false) {
  const cipher = (encrypt ? crypto.createCipheriv : crypto.createDecipheriv)(
    "aes-256-ecb",
    key,
    null,
  );
  return Buffer.concat([cipher.update(bytes), cipher.final()]);
}
function profile(c, skipKey = false) {
  if (
    !["IRP", "EWB"].includes(c.service) ||
    !["Test", "Live"].includes(c.environment)
  )
    throw Error("Choose NIC service and environment");
  const labels = {
    client: "Client ID",
    secret: "Client secret",
    username: "API username",
    password: "API password",
    auth: "Auth URL",
    generate: "Generate URL",
    ...(skipKey ? {} : { key: "NIC public key (PEM)" }),
  };
  for (const k of Object.keys(labels))
    if (!c[k]?.trim()) throw Error("Enter NIC " + labels[k]);
  for (const value of [c.auth, c.generate, c.byIrn].filter(Boolean)) {
    let u;
    try {
      u = new URL(value);
    } catch {
      throw Error("Invalid NIC URL: " + value);
    }
    if (
      u.protocol !== "https:" ||
      u.port ||
      u.search ||
      u.hash ||
      u.username ||
      u.password ||
      !/(^|\.)(nic\.in|gst\.gov\.in)$/.test(u.hostname)
    )
      throw Error(
        "Use exact HTTPS endpoints on nic.in or gst.gov.in (no ports or query parameters)",
      );
    if (
      /sandbox|trial|test|uat|staging|dev\./i.test(value) !==
      (c.environment === "Test")
    )
      throw Error(
        c.environment === "Test"
          ? "Sandbox/Test profile requires a test/sandbox/UAT NIC URL"
          : "Live profile cannot use a test/sandbox/UAT NIC URL",
      );
  }
  if (!skipKey) {
    const publicKey = crypto.createPublicKey(c.key);
    if (
      publicKey.asymmetricKeyType !== "rsa" ||
      publicKey.asymmetricKeyDetails.modulusLength < 2048
    )
      throw Error("Select a valid 2048-bit+ NIC RSA public key");
  }
  return c;
}
function payload(d, v, mode, saved = {}) {
  if (
    ![
      "E-invoice",
      "E-invoice + transport",
      "E-way bill",
      "E-way by IRN",
    ].includes(mode)
  )
    throw Error("Choose NIC operation");
  const bill = mode.startsWith("E-way");
  if (
    (!bill && saved.irn) ||
    ((bill || mode === "E-invoice + transport") && saved.eway)
  )
    throw Error("Reference already recorded");
  if (mode === "E-way bill") {
    if (saved.irn) throw Error("Use E-way by IRN");
    const {
      userGstin,
      actualFromStateCode,
      actualToStateCode,
      itemList,
      ...rest
    } = supplyJSON(d, v, mode).billLists[0];
    return {
      ...rest,
      actFromStateCode: actualFromStateCode,
      actToStateCode: actualToStateCode,
      transMode: "1",
      subSupplyDesc: "",
      fromAddr2: "",
      toAddr2: "",
      transDocDate: "",
      transDocNo: "",
      transporterId: "",
      transporterName: "",
      itemList: itemList.map(({ cessNonAdvol, ...l }) => ({
        ...l,
        cessNonadvol: cessNonAdvol,
      })),
    };
  }
  if (mode === "E-way by IRN") {
    if (!/^[a-f0-9]{64}$/i.test(saved.irn || ""))
      throw Error("Record IRN first");
    return {
      Irn: saved.irn,
      ...supplyJSON(d, v, "E-invoice + transport")[0].EwbDtls,
    };
  }
  return supplyJSON(d, v, mode)[0];
}
function message(r) {
  let errors = r.ErrorDetails || r.error || r.Error || r.errorCodes;
  if (typeof errors === "string")
    try {
      errors = JSON.parse(Buffer.from(errors, "base64").toString());
    } catch {}
  return String(
    Array.isArray(errors)
      ? errors.map((e) => e.ErrorCode + " " + e.ErrorMessage).join(", ")
      : errors?.errorCodes || errors || "Check NIC response",
  ).slice(0, 350);
}
async function request(url, headers, body, send) {
  const res = await send(url, {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) throw Error("NIC HTTP " + res.status);
  const r = await res.json();
  if (String(r.Status ?? r.status) === "0") {
    const error = Error("NIC rejected request · " + message(r));
    error.rejected = true;
    throw error;
  }
  if (String(r.Status ?? r.status) !== "1")
    throw Error("Unexpected NIC response");
  return r;
}
async function generate(
  c,
  gstin,
  mode,
  data,
  reserve,
  send = fetch,
  random = crypto.randomBytes,
) {
  profile(c);
  const ewb = c.service === "EWB";
  if (ewb !== (mode === "E-way bill")) throw Error("Wrong API service");
  const target = mode === "E-way by IRN" ? c.byIrn : c.generate;
  if (!target) throw Error("Configure NIC E-way by IRN URL");
  const key = random(32);
  const credentials = ewb
    ? {
        action: "ACCESSTOKEN",
        username: c.username,
        password: c.password,
        app_key: b64(key),
      }
    : {
        UserName: c.username,
        Password: c.password,
        AppKey: b64(key),
        ForceRefreshAccessToken: false,
      };
  const Data = b64(
    crypto.publicEncrypt(
      { key: c.key, padding: crypto.constants.RSA_PKCS1_PADDING },
      Buffer.from(b64(JSON.stringify(credentials))),
    ),
  );
  const headers = ewb
    ? { "client-id": c.client, "client-secret": c.secret, gstin }
    : { client_id: c.client, client_secret: c.secret, gstin };
  const auth = await request(c.auth, headers, { Data }, send);
  const session = ewb ? auth : auth.Data;
  const token = session?.AuthToken || session?.authtoken;
  if (!token) throw Error("NIC authentication failed");
  const sek = aes(key, Buffer.from(session.Sek || session.sek, "base64"));
  const raw = JSON.stringify(data);
  const encrypted = b64(aes(sek, Buffer.from(ewb ? b64(raw) : raw), true));
  const body = ewb
    ? { action: "GENEWAYBILL", data: encrypted }
    : { Data: encrypted };
  reserve();
  const r = await request(
    target,
    { ...headers, authtoken: token, ...(ewb ? {} : { user_name: c.username }) },
    body,
    send,
  );
  const clear = aes(sek, Buffer.from(r.Data || r.data, "base64"))
    .toString()
    .trim();
  const result = JSON.parse(
    clear.startsWith("{") ? clear : Buffer.from(clear, "base64").toString(),
  );
  const irn = result.Irn,
    eway = String(result.EwbNo || result.ewayBillNo || "");
  if (mode.startsWith("E-invoice")) {
    if (
      !/^[a-f0-9]{64}$/i.test(irn || "") ||
      !result.AckNo ||
      !result.SignedQRCode ||
      !result.SignedInvoice
    )
      throw Error("Incomplete NIC acknowledgement");
    const signed = JSON.parse(
      Buffer.from(result.SignedInvoice.split(".")[1], "base64url").toString(),
    );
    const invoice =
      typeof signed.data === "string" ? JSON.parse(signed.data) : signed.data;
    if (
      invoice?.DocDtls?.No !== data.DocDtls.No ||
      invoice?.SellerDtls?.Gstin !== gstin ||
      invoice?.BuyerDtls?.Gstin !== data.BuyerDtls.Gstin ||
      Number(invoice?.ValDtls?.TotInvVal) !== data.ValDtls.TotInvVal ||
      (invoice?.Irn && invoice.Irn !== irn)
    )
      throw Error("Returned document mismatch");
  } else if (!/^\d{12}$/.test(eway)) throw Error("Missing e-way number");
  return {
    irn: irn || "",
    eway,
    ack: String(result.AckNo || ""),
    ackDate: result.AckDt || "",
    signedQR: result.SignedQRCode || "",
    signedInvoice: result.SignedInvoice || "",
    validTill: result.EwbValidTill || result.validUpto || "",
    issued: result.EwbDt || result.ewayBillDate || "",
    remarks: result.Remarks || result.alert || "",
  };
}
module.exports = { generate, profile, payload };
