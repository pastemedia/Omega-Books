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
    await press("Rewards");
    await p.getByLabel("Member discount (%)").fill("5");
    await press("Save membership");
    await p.getByText("Active", { exact: true }).waitFor();
    await press("Coupons");
    await p.getByLabel("Coupon code").fill("WELCOME");
    await p.getByLabel("Value (₹)").fill("50");
    await press("Save coupon");
    await p.getByText("WELCOME", { exact: true }).waitFor();
    await press("Gift vouchers");
    await p.getByLabel("Voucher code").fill("OMEGA-502");
    await p.getByLabel("Value (₹)").fill("500");
    await press("Issue voucher");
    await p.getByText("OMEGA-502", { exact: true }).click();
    await p.waitForSelector(".invoice");
    await p.pdf({ path: "/tmp/voucher.pdf", preferCSSPageSize: true });
    await p.keyboard.press("Escape");
    await press("Point of sale");
    await p.locator("#party").selectOption({ index: 1 });
    await p.fill("#search", "1001");
    await p.keyboard.press("Enter");
    await p.locator(".offers summary").click();
    await p.getByLabel("Coupon code").fill("WELCOME");
    await p.getByLabel("Voucher code").fill("OMEGA-502");
    await p.getByText(/After voucher/).waitFor();
    await capture("rewards");
    await p.keyboard.press("F9");
    await p.waitForSelector(".invoice");
    await p.keyboard.press("Escape");
    await press("Rewards");
    await press("Activity");
    await p.getByText("OMEGA-502", { exact: true }).waitFor();
    await capture("activity");
    const d = await p.evaluate(() => JSON.parse(localStorage.books));
    assert.equal(d.docs[0].reward.gift, 50000);
    assert.equal(d.docs[0].reward.saving, 5000);
    assert.ok(d.docs[0].reward.membership > 0);
    console.log("Rewards UI passed");
  } finally {
    await browser.close();
  }
})();
