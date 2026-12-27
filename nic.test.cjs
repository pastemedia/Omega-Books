const test = require("node:test"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto"),
  fs = require("fs");
const { DatabaseSync } = require("node:sqlite");
const { generate, profile, payload } = require("./app/nic.cjs");
const { blank, fresh, irpPreview } = require("./app/logic.cjs");
const key = crypto
  .generateKeyPairSync("rsa", { modulusLength: 2048 })
  .publicKey.export({ type: "spki", format: "pem" });
const config = {
  environment: "Live",
  service: "IRP",
  username: "user",
  password: "mock",
  client: "id",
  secret: "demo",
  key,
  auth: "https://example.nic.in/auth",
  generate: "https://example.nic.in/generate",
  byIrn: "https://example.nic.in/ewb",
};
const irn = "a".repeat(64),
  eway = "123456789012",
  gstin = "14AAAAA0000A1Z9";
const books = fresh("Synthetic");
books.settings.gst = gstin;
books.settings.irn = true;
books.items = [
  {
    id: "i",
    name: "Example",
    stock: 3,
    rate: 18,
    price: 10000,
    cost: 5000,
    unit: "pcs",
    hsn: "8518",
  },
];
books.parties = [{ id: "p", name: "Synthetic buyer", gst: "14BBBBB0000B1Z0" }];
const sale = {
  ...blank("Sale"),
  party: "p",
  place: "14",
  lines: [{ ...books.items[0], qty: 1 }],
};
const invoice = irpPreview(books, sale);
const fields = {
  fromAddress: "Central road",
  toAddress: "South road",
  fromCity: "Imphal",
  toCity: "Imphal",
  fromPin: "795001",
  toPin: "795002",
  distance: "12",
  vehicle: "MN01AB1234",
};
test("NIC endpoint safety and duplicate controls", () => {
  assert.throws(() =>
    profile({ ...config, auth: "https://nic.in.example.org/" }),
  );
  assert.throws(() => profile({ ...config, environment: "Test" }));
  assert.throws(() => payload(invoice, fields, "E-invoice", { irn }));
  assert.throws(() => payload(invoice, fields, "E-way bill", { irn }));
});
for (const mode of [
  "E-invoice",
  "E-way by IRN",
  "E-way bill",
  "E-invoice + transport",
])
  test("NIC encrypted request and reply · " + mode, async () => {
    const ewb = mode === "E-way bill",
      by = mode === "E-way by IRN";
    const d = ewb
      ? {
          ...invoice,
          settings: { ...invoice.settings, irn: false },
          person: { name: "Consumer" },
        }
      : invoice;
    const data = payload(d, fields, mode, by ? { irn } : {});
    const appKey = crypto.randomBytes(32),
      session = crypto.randomBytes(32);
    function encrypt(k, b) {
      const c = crypto.createCipheriv("aes-256-ecb", k, null);
      return Buffer.concat([c.update(b), c.final()]).toString("base64");
    }
    let sent = 0,
      reserved = false;
    const send = async (url, o) => {
      sent++;
      const body = JSON.parse(o.body);
      if (sent === 1) {
        assert.equal(url, config.auth);
        assert.ok(body.Data);
        const sek = encrypt(appKey, session);
        return {
          ok: true,
          json: () =>
            ewb
              ? { status: "1", sek, authtoken: "mock" }
              : { Status: 1, Data: { Sek: sek, AuthToken: "mock" } },
        };
      }
      assert.equal(reserved, true);
      assert.equal(url, by ? config.byIrn : config.generate);
      const bytes = JSON.stringify(data);
      assert.equal(
        body.Data || body.data,
        encrypt(session, ewb ? Buffer.from(bytes).toString("base64") : bytes),
      );
      if (ewb) {
        assert.equal(data.actToStateCode, 14);
        assert.equal(body.action, "GENEWAYBILL");
      }
      if (by) assert.equal(data.Irn, irn);
      const signed =
        "x." +
        Buffer.from(
          JSON.stringify({ data: JSON.stringify({ ...data, Irn: irn }) }),
        ).toString("base64url") +
        ".x";
      const response = JSON.stringify(
        ewb
          ? { ewayBillNo: eway }
          : by
            ? { EwbNo: eway }
            : {
                Irn: irn,
                SignedInvoice: signed,
                SignedQRCode: "mock",
                AckNo: 100,
              },
      );
      return {
        ok: true,
        json: () =>
          ewb
            ? {
                status: "1",
                data: encrypt(
                  session,
                  Buffer.from(response).toString("base64"),
                ),
              }
            : { Status: 1, Data: encrypt(session, response) },
      };
    };
    const r = await generate(
      { ...config, service: ewb ? "EWB" : "IRP" },
      gstin,
      mode,
      data,
      () => (reserved = true),
      send,
      () => appKey,
    );
    assert.equal(sent, 2);
    assert.equal(ewb || by ? r.eway : r.irn, ewb || by ? eway : irn);
  });
test("Direct NIC timeout is retained, reissue blocked and confirmed sale posted once", async () => {
  const db = new DatabaseSync(":memory:");
  const store = require("./app/store.cjs")(db);
  store.atomic(() => store.write("company", null, books));
  const root = fs.mkdtempSync("/tmp/nic-test-");
  fs.writeFileSync(root + "/key.pem", key);
  let attempts = 0;
  const run = require("./app/nic-desk.cjs")({
    db,
    root,
    storage: {
      isEncryptionAvailable: () => true,
      encryptString: (s) => Buffer.from(s),
      decryptString: (b) => b.toString(),
    },
    dialog: {
      showOpenDialogSync: () => [root + "/key.pem"],
      showMessageBoxSync: () => 1,
    },
    store,
    transaction: store.atomic,
    log: () => {},
    daily: () => {},
    issue: async (c, g, m, p, reserve) => {
      reserve();
      if (++attempts === 1) throw Error("timeout");
      return { irn, ack: "123" };
    },
  });
  const args = {
    ...config,
    rev: books.rev,
    mode: "E-invoice",
    no: invoice.no,
    sale,
    fields,
  };
  const call = (m, p = args) => run("company", "owner", books, m, p);
  await call("nicSave", config);
  await assert.rejects(call("nicGenerate"), /unknown/);
  await assert.rejects(call("nicGenerate"), /already sent/);
  const status = await call("nicStatus");
  await call("nicRelease", { ...args, ref: status.pending[0].ref });
  const { data } = await call("nicGenerate");
  assert.equal(data.items[0].stock, 2);
  assert.equal(data.finance.portal[sale.id].irn, irn);
  assert.equal(books.docs.length, 0);
  await assert.rejects(call("nicGenerate"), /already sent/);
  assert.equal(attempts, 2);
  db.close();
});

test("Combined generation cannot duplicate a recorded e-way bill", () => {
  assert.throws(
    () => payload(invoice, fields, "E-invoice + transport", { eway }),
    /already recorded/,
  );
});

test("nicStatus returns non-secret config and nicReconcile resolves timed-out pending request", async () => {
  const db = new DatabaseSync(":memory:");
  const store = require("./app/store.cjs")(db);
  store.atomic(() => store.write("company", null, books));
  const root = fs.mkdtempSync("/tmp/nic-reconcile-");
  fs.writeFileSync(root + "/key.pem", key);
  const run = require("./app/nic-desk.cjs")({
    db,
    root,
    storage: {
      isEncryptionAvailable: () => true,
      encryptString: (s) => Buffer.from(s),
      decryptString: (b) => b.toString(),
    },
    dialog: {
      showOpenDialogSync: () => [root + "/key.pem"],
      showMessageBoxSync: () => 1,
    },
    store,
    transaction: store.atomic,
    log: () => {},
    daily: () => {},
    issue: async (c, g, m, p, reserve) => {
      reserve();
      throw Error("timeout");
    },
  });
  const args = {
    ...config,
    rev: books.rev,
    mode: "E-invoice",
    no: invoice.no,
    sale,
    fields,
  };
  const call = (m, p = args) => run("company", "owner", books, m, p);
  await call("nicSave", config);
  const savedStatus = await call("nicStatus");
  assert.equal(savedStatus.config.username, config.username);
  assert.equal(savedStatus.config.client, config.client);
  assert.equal(savedStatus.config.password, undefined);
  assert.equal(savedStatus.config.secret, undefined);

  await assert.rejects(call("nicGenerate"), /unknown/);
  const pendingStatus = await call("nicStatus");
  assert.equal(pendingStatus.pending.length, 1);

  const reconciled = await call("nicReconcile", {
    ...args,
    ref: pendingStatus.pending[0].ref,
    irn,
    ack: "ACK-99",
    sale,
  });
  assert.equal(reconciled.pending.length, 0);
  assert.ok(reconciled.data);
  assert.equal(reconciled.data.docs[0].kind, "Sale");
  assert.equal(reconciled.data.finance.portal[sale.id].irn, irn);
  assert.equal(reconciled.data.finance.portal[sale.id].ack, "ACK-99");
  db.close();
});

