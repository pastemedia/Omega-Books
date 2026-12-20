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
    await press("Drawer");
    await p.getByLabel("Opening float (₹)").fill("500");
    await press("Open shift");
    await p.fill("#search", "3*1001");
    await p.keyboard.press("Enter");
    assert.equal(
      await p.getByLabel("Quantity", { exact: true }).inputValue(),
      "3",
    );
    await p.keyboard.press("Control+2");
    await p.waitForSelector("dialog[open]");
    await p.keyboard.press("Control+Enter");
    await p.waitForSelector("dialog[open]", { state: "hidden" });
    await p.keyboard.press("Control+g");
    await press("Cash out");
    await p.getByLabel("Cash removed (₹)").fill("100");
    await p.getByLabel("Reason / note").fill("Safe deposit");
    await press("Record movement");
    await p.locator(".till").getByText("Safe deposit", { exact: true }).waitFor();
    await capture("drawer");
    await press("Close shift");
    await p.getByLabel("Counted cash (₹)").fill("400");
    await press("Confirm close");
    await p.locator(".till").getByText(/Closed by/).waitFor();
    await p.pdf({ path: "/tmp/shift.pdf", format: "A4" });
    const d = await p.evaluate(() => JSON.parse(localStorage.books));
    assert.equal(d.docs[0].method, "UPI");
    assert.equal(d.shifts[0].counted, 40000);
    console.log("Drawer UI passed");
  } finally {
    await browser.close();
  }
})();
