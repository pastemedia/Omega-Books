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
    await press("Banking");
    await press("Transfers");
    await p.getByLabel("From", { exact: true }).selectOption("UPI");
    await p.getByLabel("Amount ₹").fill("500");
    await p.getByLabel("Reference").fill("Settlement");
    await press("Record transfer");
    await p.getByText("JV-00001").first().waitFor();
    await press("Import CSV");
    const day = await p.evaluate(() => new Date().toLocaleDateString("sv-SE"));
    const file = "/tmp/statement22.csv";
    require("node:fs").writeFileSync(
      file,
      "Date,Description,Reference,Debit,Credit\n" +
        day +
        ",UPI settlement,UTR001,,500\n" +
        day +
        ",Bank charges,FEE001,15,",
    );
    await p.locator("input[type=file]").first().setInputFiles(file);
    await press("Import 2 rows");
    await p.getByText("statement22.csv").waitFor();
    await press("Reconcile");
    await p
      .getByText(/UTR001/)
      .first()
      .click();
    await p
      .getByRole("row", { name: /JV-00001/ })
      .first()
      .press("Enter");
    await press("Match JV-00001");
    await p.getByRole("button", { name: "Undo", exact: true }).waitFor();
    await capture("bank22");
    await press("Cash flow");
    await capture("flow22");
    await press("Bank accounts");
    await p.getByLabel("Account name").fill("Business account");
    await press("Add account");
    await p.getByLabel("Statement account").waitFor();
    assert.equal(
      await p.getByLabel("Statement account").inputValue(),
      "Business account",
    );
    await press("Cheques");
    await p.getByLabel("Cheque number").fill("000123");
    await p.getByLabel("Party", { exact: true }).selectOption({ index: 1 });
    await p.getByLabel("Amount ₹").fill("150");
    await press("Register cheque");
    await press("Resolve");
    await press("Confirm outcome");
    await p.getByText("Cleared", { exact: true }).waitFor();
    console.log("Banking OK");
  } finally {
    await browser.close();
  }
})();
