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
    await press("Fulfilment");
    await press("New sales order");
    await p.locator("#party").selectOption({ index: 1 });
    await p.fill("#search", "4*1001");
    await p.keyboard.press("Enter");
    await press("Save sales order");
    await press("Fulfilment");
    await p.locator(".dispatch tbody tr").first().click();
    await p.getByLabel("Dispatch Studio Headphones").fill("2");
    await p.getByLabel("Invoice due date").fill("2035-03-01");
    await capture("dispatch21");
    await p.getByRole("button", { name: /Dispatch & invoice/ }).click();
    await press("Preview");
    await p.waitForSelector(".invoice");
    await p.pdf({ path: "/tmp/challan21.pdf", preferCSSPageSize: true });
    await p.keyboard.press("Escape");
    await press("Advances");
    await press("New advance");
    await p.locator("#party").selectOption({ index: 1 });
    await p.getByLabel("Amount ₹", { exact: true }).fill("500");
    await p.keyboard.press("Control+Enter");
    await press("Fulfilment");
    await press("Advances");
    await p.locator(".dispatch tbody tr").first().click();
    await p.getByLabel("Open invoice").selectOption({ index: 1 });
    await p.getByLabel("Amount to apply (₹)").fill("100");
    await press("Apply advance");
    await p.getByText("₹400", { exact: true }).first().waitFor();
    const data = await p.evaluate(() => JSON.parse(localStorage.books));
    const sale = data.docs.find((d) => d.salesOrderId && d.kind === "Sale");
    assert.equal(data.docs[0].kind, "Advance applied");
    await press("Reminders");
    await p
      .locator(".dispatch tbody")
      .getByText(sale.no, { exact: true })
      .click();
    await p
      .getByLabel("Follow-up note")
      .fill("Customer requested invoice copy");
    const today = await p.evaluate(() =>
      new Date().toLocaleDateString("sv-SE"),
    );
    await p.getByLabel("Next follow-up").fill(today);
    await press("Save follow-up");
    await p.getByText(/Customer requested invoice copy/).waitFor();
    await capture("reminders21");
    await press("Overview");
    await p.getByRole("button", { name: /Payment follow-ups due/ }).waitFor();
    await p.keyboard.press("Control+m");
    await p.waitForSelector(".dispatch");
    assert.equal(await p.locator(".dispatch tbody tr").count(), 1);

    console.log("Fulfilment UI passed");
  } finally {
    await browser.close();
  }
})();
