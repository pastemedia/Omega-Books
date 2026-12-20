const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  { _electron } = require("playwright-core"),
  { fresh, blank } = require("./app/logic.cjs"),
  lan = require("./app/lan.cjs");
test("LAN staff, TLS pairing, concurrent sales, audit, revocation and disconnect", async (t) => {
  async function launch() {
    const dir = fs.mkdtempSync("/tmp/omega-lan-");
    const app = await _electron.launch({
      executablePath: "/tmp/e/electron",
      args: [
        "--no-sandbox",
        "--disable-gpu",
        "--user-data-dir=" + dir,
        __dirname + "/app",
      ],
    });
    t.after(async () => {
      await app.close();
      fs.rmSync(dir, { recursive: true, force: true });
    });
    const p = await app.firstWindow();
    p.setDefaultTimeout(8000);
    await p.waitForSelector("h1");
    return {
      p,
      call: (...args) => p.evaluate((args) => window.desk(...args), args),
    };
  }
  const host = await launch(),
    worker = await launch();
  const data = fresh("Acme");
  data.items = [
    {
      id: "i",
      sku: "1",
      stock: 10,
      name: "Product",
      price: 1000,
      cost: 500,
      rate: 18,
      unit: "pcs",
    },
  ];
  await host.call("open", "Acme", "Owner", "secret77", data);
  await host.call("staff", "Jane", "secret77", "Cashier");
  await host.call("staff", "Bob", "secret77", "Manager");
  await host.p.click(".company");
  await host.p.fill("input[type=password]", "secret77");
  await host.p.click("#submit");
  await host.p.waitForSelector('.company:has-text("Acme")');
  await host.p.click('aside button:has-text("Settings")');
  await host.p.click('button:has-text("Start LAN sharing")');
  const code = await host.p.getByLabel("Private LAN code").inputValue();
  await assert.rejects(
    lan.connect(
      code.replace(/\/[a-f0-9]{32}\//, "/" + "0".repeat(32) + "/"),
      "Jane",
      "secret77",
    ),
    /Host code/,
  );
  await assert.rejects(lan.connect(code, "Owner", "secret77"), /staff/);
  const bob = await lan.connect(code, "Bob", "secret77");
  t.after(() => bob.close());
  const { p, call } = worker;
  await p.click(".company");
  await p.click('button:has-text("Join LAN")');
  await p.getByLabel("LAN code").fill(code);
  await p.getByLabel("Username").fill("Jane");
  await p.fill("input[type=password]", "secret77");
  await p.click("#submit");
  await p.waitForSelector('header button:has-text("LAN staff")');
  await assert.rejects(call("backup"), /Host only/);
  const sale = () => ({ ...blank(), lines: [{ ...data.items[0], qty: 1 }] });
  const result = await Promise.allSettled([
    call("checkout", 0, sale()),
    bob.call("checkout", 0, sale()),
  ]);
  assert.equal(result.filter((r) => r.status === "fulfilled").length, 1);
  assert.match(
    String(result.find((r) => r.status === "rejected").reason),
    /Stale/,
  );
  const current = await call("sync", 0);
  assert.equal(current.data.items[0].stock, 9);
  await call("checkout", 1, sale());
  const changes = await bob.call("sync", 0, true);
  assert.deepEqual(
    changes.changes.map((d) => d.rev),
    [1, 2],
  );
  assert.equal(changes.changes[1].items[0][1].stock, 8);
  const latest = (await host.call("sync", 0)).data;
  assert.equal(latest.items[0].stock, 8);
  assert.equal(new Set(latest.docs.map((d) => d.no)).size, 2);
  assert.ok(
    (await host.call("log")).some(
      (r) => r.user === "Jane" && r.action.startsWith("Sale "),
    ),
  );
  await host.call("access", "Jane", "Cashier", false, "");
  await assert.rejects(call("sync", 2), /Access changed/);
  await host.p.click('button:has-text("Stop sharing")');
  await assert.rejects(bob.call("sync", 2), /disconnected/);
});
