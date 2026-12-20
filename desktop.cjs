const { _electron } = require("playwright-core"),
  fs = require("fs"),
  assert = require("node:assert/strict");
(async () => {
  let dir = fs.mkdtempSync("/tmp/omega-books-");
  const built = process.env.TEST_PACKAGE;
  const folder = built ? fs.mkdtempSync("/tmp/Business records ₹ ") : dir;
  if (built)
    fs.writeFileSync(built + "/omega-data-path.txt", folder, "utf16le");
  let app = await _electron.launch({
    executablePath: built ? built + "/Omega Books" : "/tmp/e/electron",
    args: [
      "--no-sandbox",
      "--disable-gpu",
      "--user-data-dir=" + dir,
      ...(built ? [] : [__dirname + "/app"]),
    ],
    timeout: 8000,
  });
  try {
    const p = await app.firstWindow();
    p.on("pageerror", (e) => console.log(e));
    p.on("console", (m) => console.log(m.text().slice(0, 160)));
    p.setDefaultTimeout(3500);
    await p.waitForSelector("h1");
    await p.click(".company");
    await p.waitForTimeout(150);
    await p.selectOption("dialog select", "+");
    await p.locator("dialog input").nth(0).fill("Acme");
    await p.fill("input[type=password]", "secret77");
    await p.click("#submit");
    await p.waitForTimeout(250);
    await p.waitForSelector('.company:has-text("Acme")');
    await p.click('aside button:has-text("Inventory")');
    await p.click("header .primary");
    await p.locator("dialog input").first().fill("Test");
    await p.getByLabel("Stock", { exact: true }).fill("10");
    await p.getByLabel("Selling price ₹").fill("100");
    await p.click("#submit");
    await p.waitForTimeout(250);
    await p.waitForSelector(".product");
    await p.keyboard.press("F2");
    await p.waitForSelector("#search");
    await p.click(".product");
    await p.waitForSelector(".line");
    await p.keyboard.press("F9");
    await p.waitForTimeout(350);
    await p.waitForSelector(".invoice");
    fs.writeFileSync(
      "/tmp/check.pdf",
      Buffer.from(
        await app.evaluate(async ({ BrowserWindow }) =>
          (
            await BrowserWindow.getAllWindows()[0].webContents.printToPDF({
              preferCSSPageSize: true,
            })
          ).toString("base64"),
        ),
        "base64",
      ),
    );
    await p.keyboard.press("Escape");
    await p.reload();
    await p.waitForSelector("input[type=password]");
    await p.fill("input[type=password]", "secret77");
    await p.click("#submit");
    await p.waitForTimeout(250);
    await p.waitForSelector('td:has-text("INV")');
    let data = await p.evaluate(
      async () => (await window.desk("open", "Acme", "Owner", "secret77")).data,
    );
    assert.equal(data.items[0].stock, 9);
    assert.equal(data.docs[0].total, 11800);
    const file = dir + "/snapshot.json";
    await app.evaluate(({ dialog }, f) => {
      dialog.showSaveDialogSync = () => f;
      dialog.showOpenDialogSync = () => [f];
    }, file);
    const call = (...args) => p.evaluate((a) => window.desk(...a), args);
    assert.equal(await call("backup"), true);
    assert.equal(JSON.parse(fs.readFileSync(file)).docs[0].total, 11800);
    await call("staff", "Clerk", "testing77", "Cashier");
    await assert.rejects(call("open", "Acme", "Clerk", "wrong"));
    const clerk = await call("open", "Acme", "Clerk", "testing77");
    assert.equal(clerk.role, "Cashier");
    await assert.rejects(call("backup"));
    await assert.rejects(
      call("save", { ...data, rev: data.rev + 1, items: [] }, "Inventory"),
    );
    await call("open", "Acme", "Owner", "secret77");
    await call("save", { ...data, rev: data.rev + 1, items: [] }, "Inventory");
    const restored = await call("restore");
    assert.equal(restored.items[0].stock, 9);
    assert.equal((await call("log"))[0].action, "Restored");
    assert(fs.readdirSync(folder).some((name) => name.startsWith("daily-")));
    assert.equal(await call("location"), folder);
    console.log("Desktop OK", folder);
  } finally {
    await app.close();
  }
})();
