const { chromium } = require("playwright-core");
(async () => {
  let b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 1366, height: 850 } });
    p.setDefaultTimeout(2500);
    p.on("pageerror", (e) => console.log("error", e.message));
    p.on("console", (m) => console.log(m.text().slice(0, 130)));
    await p.goto("http://127.0.0.1:8844/");
    await p.waitForSelector("h1");
    await p.waitForTimeout(350);
    await p.screenshot({ path: "/tmp/overview.png" });
    await p.keyboard.press("F2");
    await p.fill("#search", "1001");
    await p.keyboard.press("Enter");
    await p.waitForSelector(".line");
    await p.screenshot({ path: "/tmp/pos.png" });
    await p.keyboard.press("F9");
    await p.waitForSelector(".invoice");
    for (const name of [
      "A4",
      "A5",
      "A4 landscape",
      "A5 landscape",
      "80 mm",
      "58 mm",
    ]) {
      await p.locator("dialog select").first().selectOption(name);
      await p.pdf({ path: "/tmp/" + name + ".pdf", preferCSSPageSize: true });
    }
    await p.keyboard.press("Escape");
    await p.click('aside button:has-text("Sales")');
    await p.locator('tr:has-text("Unpaid")').first().click();
    await p.click('button:has-text("Settle")');
    await p.waitForSelector('h3:has-text("Open sales invoices")');
    await p.screenshot({ path: "/tmp/settlement.png" });
    await p.keyboard.press("F9");
    await p.waitForSelector('.invoice:has-text("RC-")');
    await p.keyboard.press("Escape");
    for (let name of [
      "Inventory",
      "Parties",
      "Settings",
      "Restaurant",
      "Manufacturing",
      "Reports",
      "GST",
      "Overview",
    ]) {
      await p.locator("aside").getByText(name, { exact: true }).click();
      await p.waitForSelector('h1:text("' + name + '")');
    }
    await p.keyboard.press("Control+k");
    await p.waitForSelector("dialog input");
    console.log("OK");
  } finally {
    await b.close();
  }
})();
