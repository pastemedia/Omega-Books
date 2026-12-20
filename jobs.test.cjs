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
    await press("Manufacturing");
    await press("New work order");
    await p.getByLabel("Planned quantity").fill("10");
    await p
      .getByLabel("Job / specification reference")
      .fill("Assembly run 101");
    await press("Create work order");
    await press("Materials");
    await p.locator(".factory tbody").getByText("Spare Parts").waitFor();
    await press("Work orders");
    await p.getByText("WO-00001", { exact: true }).click();
    await press("Issue materials & start");
    await p.getByLabel("Reference or reason").fill("Assembly labour and setup");
    await p.getByLabel("Labour (₹)").fill("200");
    await p.getByLabel("Overhead (₹)").fill("100");
    await press("Record costs");
    await p.getByText("Production costs", { exact: true }).waitFor();
    await capture("wip20");
    await p.getByLabel("Quality checked").check();
    await press("Receive finished goods");
    await p.getByText("Finished goods", { exact: true }).waitFor();
    await capture("job20");
    await press("Job sheet");
    await p.waitForSelector(".invoice");
    await p.pdf({ path: "/tmp/finish20.pdf", preferCSSPageSize: true });
    await p.keyboard.press("Escape");
    const data = await p.evaluate(() => JSON.parse(localStorage.books));
    assert.equal(data.jobs[0].absorbed, 130000);
    assert.equal(data.jobs[0].wip, 0);
    await press("Profitability");
    await p.locator(".factory tbody").getByText("Studio Headphones").waitFor();
    console.log("Manufacturing UI passed");
  } finally {
    await browser.close();
  }
})();
