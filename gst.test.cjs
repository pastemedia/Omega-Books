const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    p.setDefaultTimeout(4000);
    p.on("pageerror", (e) => {
      console.error(e.message);
      process.exitCode = 1;
    });
    const press = async (n) =>
      p.getByRole("button", { name: n, exact: true }).click();
    async function capture(name) {
      await p.mouse.move(0, 0);
      await p.waitForTimeout(200);
      await p.screenshot({ path: "/tmp/" + name + ".png" });
    }
    await p.goto("http://127.0.0.1:8844");
    p.on("dialog", (d) => d.accept());
    const { fresh, blank, post, date } = require("./app/logic.cjs");
    let db = fresh("Example Works");
    db.settings.gst = "14AAAAA0000A1Z9";
    db.settings.address = "Main Street";
    db.parties = [
      {
        id: "b",
        name: "Example Buyer",
        gst: "14BBBBB0000B1Z0",
        address: "Station Road",
      },
    ];
    db.items = [
      {
        id: "x",
        name: "Demo product",
        price: 20000,
        cost: 10000,
        stock: 50,
        unit: "pcs",
        hsn: "8518",
        rate: 18,
      },
    ];
    db = post(db, {
      ...blank("Sale"),
      party: "b",
      place: "Manipur",
      lines: [{ ...db.items[0], qty: 2 }],
    });
    await p.evaluate((b) => (localStorage.books = JSON.stringify(b)), db);
    await p.reload();
    await press("GST");
    await press("JSON exports");
    async function exportData() {
      await p.getByLabel(/I reviewed/).check();
      const [dl] = await Promise.all([
        p.waitForEvent("download"),
        press("Export JSON"),
      ]);
      return JSON.parse(require("fs").readFileSync(await dl.path(), "utf8"));
    }
    assert.equal((await exportData()).b2b[0].inv[0].val, 472);
    await capture("gstr25");
    await p.getByText(/Nil, exempt, non-GST/).click();
    await p.getByLabel("Classify document").selectOption(db.docs[0].id);
    await p.getByLabel("Supply category").selectOption("operator");
    await p.getByLabel("Operator GSTIN").fill("18CCCCC0000C1ZJ");
    const json = await exportData();
    assert.equal(json.version, "GST3.2.4");
    assert.equal(json.supeco.clttx[0].suppval, 400);
    await capture("gst27");
    await p.getByLabel("Export document").selectOption(db.docs[0].id);
    for (const [key, val] of Object.entries({
      "Dispatch PIN": "795001",
      "Dispatch city": "Imphal",
      "Delivery PIN": "795002",
      "Delivery city": "Imphal",
    }))
      await p.getByLabel(key).fill(val);
    assert.equal((await exportData())[0].ValDtls.TotInvVal, 472);
    await press("E-way bill");
    await p.getByLabel("Vehicle number").fill("MN01AB1234");
    await p.getByLabel("Distance · km").fill("12");
    assert.equal((await exportData()).billLists[0].itemList[0].quantity, 2);
    await capture("eway25");
    console.log("GST JSON verified");
  } finally {
    await browser.close();
  }
})();
