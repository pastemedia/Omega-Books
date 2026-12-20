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
    async function floor() {
      await p.click('aside button:has-text("Restaurant")');
    }
    await floor();
    await p.click('.free:has-text("Table 1")');
    await p.waitForSelector("#search");
    await p.fill("#search", "1011");
    await p.keyboard.press("Enter");
    await p.fill("#qty0", "3");
    await p.fill(".instruction", "No sugar");
    await p.keyboard.press("Control+j");
    await p.waitForSelector('.invoice:has-text("KT-")');
    await p.waitForSelector('.invoice:has-text("No sugar")');
    await p.pdf({ path: "/tmp/kitchen.pdf", preferCSSPageSize: true });
    await p.keyboard.press("Escape");
    await floor();
    await p.click('button:has-text("Mark ready")');
    await p.waitForSelector('button:has-text("Mark served")');
    await p.click('button[title="Move table"]');
    await p.getByRole("dialog").getByText("Table 2", { exact: true }).click();
    await p.waitForSelector('.seat:has-text("Table 2")');
    await p.mouse.move(0, 0);
    await p.waitForTimeout(150);
    await p.screenshot({ path: "/tmp/floor.png" });
    await p.click('.seat:has-text("Table 2")');
    await p.waitForSelector("#qty0");
    await p.keyboard.press("Control+l");
    await p.fill(".splitline input", "1");
    await p.waitForSelector('dialog button:has-text("Charge")');
    await p.waitForTimeout(250);
    await p.screenshot({ path: "/tmp/split.png" });
    await p.click('dialog button:has-text("Charge")');
    await p.waitForSelector('.invoice:has-text("INV-")');
    await p.keyboard.press("Escape");
    await floor();
    await p.click('.seat:has-text("Table 2")');
    await p.waitForSelector("#qty0");
    require("node:assert/strict").equal(await p.inputValue("#qty0"), "2");
    await p.keyboard.press("F8");
    await p.getByLabel("Second method").selectOption("Card");
    await p.getByLabel("Included in tendered").fill("100");
    await p.keyboard.press("F9");
    await p.waitForSelector('.invoice:has-text("INV-")');
    await p.waitForSelector('.invoice:has-text("Card ₹100")');
    await p.keyboard.press("Escape");
    await floor();
    await p.waitForSelector('.free:has-text("Table 2")');
    await p.keyboard.press("Control+k");
    await p.waitForSelector("dialog input");
    console.log("OK");
  } finally {
    await b.close();
  }
})();
