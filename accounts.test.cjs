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
    await press("Accounts");
    await p.waitForSelector(".finance tbody");
    await capture("accounts");
    await p.locator("tr").filter({ hasText: "Sales" }).first().click();
    await p.waitForSelector('select[aria-label="Ledger account"]');
    await p.locator(".finance tbody tr").first().click();
    await p.waitForSelector(".invoice");
    await p.keyboard.press("Escape");
    await press("New journal");
    await p.getByLabel("Narration / reference").fill("Opening cash test");
    await p.locator(".entryRow select").first().selectOption("Cash");
    await p.locator(".entryRow select").last().selectOption("Capital");
    await p.locator(".entryRow").first().getByLabel("Debit").fill("7500");
    await p.locator(".entryRow").last().getByLabel("Credit").fill("7500");
    await p.keyboard.press("Control+s");
    await p.waitForSelector('td:has-text("JV-00001")');
    await press("Reverse JV-00001");
    await press("Post reversal");
    await p.waitForSelector('td:has-text("JV-00002")');
    for (const name of [
      "Cash movement",
      "Ageing",
      "Checks",
      "Profit & loss",
      "Balance sheet",
    ]) {
      await press(name);
      await p.waitForSelector(".finance table");
    }
    const download = p.waitForEvent("download");
    await press("Export CSV");
    await (await download).saveAs("/tmp/fin.csv");
    await press("GST");
    await press("Purchase review");
    await p.locator(".finance tbody tr").first().click();
    await p.getByLabel("Review", { exact: true }).selectOption("Matched");
    await p.getByLabel("Evidence or reason").fill("Example purchase register");
    await press("Save");
    await p.waitForSelector('td:has-text("Matched")');
    await press("Tax reconciliation");
    await p.waitForTimeout(3700);
    await capture("gst");
    for (const name of [
      "GSTR-1",
      "GSTR-3B",
      "Register",
      "Checks",
      "HSN / SAC",
      "Sales & purchases",
    ])
      await press(name);
    await p.reload();
    await press("Accounts");
    await press("Journals");
    assert.equal(await p.locator(".finance tbody tr").count(), 4);
    console.log("Accounts and GST UI passed");
  } finally {
    await browser.close();
  }
})();
