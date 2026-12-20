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
    await press("Warehouses");
    await p.getByLabel("Warehouse name").fill("North store");
    await press("Add warehouse");
    await press("Transfers");
    await p.getByLabel("Transfer quantity").fill("15");
    await press("Transfer stock");
    await p.getByText("TR-1", { exact: true }).waitFor();
    await press("Stock");
    await capture("warehouses");
    await press("Movements");
    await p.getByLabel("Filter warehouse").selectOption("W1");
    assert.equal(await p.locator(".depot tbody tr").count(), 1);
    await press("Price lists");
    await p.getByLabel("Minimum quantity").fill("5");
    await p.getByLabel("Unit price (₹)").fill("199");
    await press("Save rate");
    await p.getByText("Wholesale", { exact: true }).waitFor();
    await capture("prices");
    await press("Point of sale");
    await p.getByLabel("Warehouse", { exact: true }).selectOption("W1");
    const sku = await p.evaluate(
      () => JSON.parse(localStorage.books).items[0].sku,
    );
    await p.locator("#search").fill(sku);
    await p.locator("#search").press("Enter");
    await p.getByLabel("Quantity", { exact: true }).fill("5");
    assert.equal(
      await p.getByLabel("Price", { exact: true }).inputValue(),
      "199",
    );
    console.log("Warehouse and pricing UI passed");
  } finally {
    await browser.close();
  }
})();
