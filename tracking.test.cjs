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
    p.on("dialog", (d) => d.accept());
    await press("Batches & serials");

    await p.getByLabel("Batch code").fill("BT-021");
    await p.getByLabel("Expiry", { exact: true }).fill("2030-01-01");
    const stock = Number(
      (await p.locator(".depot form p").innerText()).split(" ")[1],
    );
    await p.getByLabel("Assign quantity").fill(String(stock));
    await press("Enable / assign stock");
    await p.getByText("BT-021", { exact: true }).first().waitFor();
    await capture("tracking");
    await press("Stock count");
    await p.getByLabel("Batch code").fill("BT-021");
    await p.getByLabel("Counted quantity").fill(String(stock - 1));
    await p.getByLabel("Reason / count sheet").fill("Shelf check");
    await press("Record count");
    await p.getByText("Shelf check", { exact: true }).waitFor();
    await capture("counts");
    await press("Labels");
    await p.getByLabel("Copies").fill("25");
    await p.waitForSelector(".stockLabel svg rect");
    await p.pdf({ path: "/tmp/labels.pdf", preferCSSPageSize: true });
    await press("Point of sale");
    await p.fill("#search", "1001");
    await p.keyboard.press("Enter");
    await p.getByLabel("On hand", { exact: true }).selectOption("BT-021");
    await p.keyboard.press("F9");
    await p.waitForSelector(".invoice");
    assert.equal(
      await p.evaluate(
        () => JSON.parse(localStorage.books).items[0].lots[0].qty,
      ),
      stock - 2,
    );
    console.log("Tracking, counts and label UI passed");
  } finally {
    await browser.close();
  }
})();
