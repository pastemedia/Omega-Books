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
    await press("Procurement");
    await press("Supplier prices");
    await p.getByLabel("Net unit price (₹)").fill("500");
    await press("Save quote");
    await p.getByText("Quote", { exact: true }).waitFor();
    await capture("prices19");
    await p.getByText("Quote", { exact: true }).click();
    await p.getByLabel("Quantity", { exact: true }).fill("4");
    await press("Submit for approval");
    await press("Procurement");
    await p.getByText("Pending", { exact: true }).first().click();
    await press("Approve order");
    await p.getByLabel("Receive Studio Headphones").fill("2");
    await capture("order19");
    await press("Post receipt");
    await p.getByText("GRN-00001", { exact: true }).click();
    await press("Preview");
    await p.waitForSelector(".invoice");
    await p.pdf({ path: "/tmp/receipt19.pdf", preferCSSPageSize: true });
    await p.keyboard.press("Escape");
    await p.getByLabel("Supplier invoice number").fill("SUP-123");
    await press("Record supplier bill");
    await p.locator(".procurement tbody").getByText(/PUR-/).first().waitFor();
    const db = await p.evaluate(() => JSON.parse(localStorage.books));
    assert.equal(db.docs[0].kind, "Purchase");
    assert.equal(db.docs[0].movements.length, 0);
    assert.equal(db.docs[1].movements[0].q, 2);
    console.log("Buying UI passed");
  } finally {
    await browser.close();
  }
})();
