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
    await press("Migration");
    const dl = p.waitForEvent("download", { timeout: 4000 });
    await press("Excel template");
    await (await dl).saveAs("/tmp/items-template.xlsx");
    const write = (await import("write-excel-file/node")).default;
    const data = [
      ["name", "sku", "price", "stock"],
      ["Test lamp", "0003", 250, 3],
    ];
    await write(data.map((row) => row.map((value) => ({ value })))).toFile(
      "/tmp/sample23.xlsx",
    );
    const upload = () =>
      p.getByLabel("Migration file").setInputFiles("/tmp/sample23.xlsx");
    await upload();
    await p.getByText(/1 ready/).waitFor();
    await capture("migration23");
    await press("Import 1 item");
    await p.getByText(/1 ready/).waitFor({ state: "hidden" });
    await upload();
    await p.getByText(/Duplicate SKU/).waitFor();
    await press("Customers & suppliers");
    const partyTemplate = p.waitForEvent("download");
    await press("Excel template");
    await (await partyTemplate).saveAs("/tmp/parties-template.xlsx");

    await p.getByLabel("Migration file").setInputFiles({
      name: "test.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("name,type,phone\nAlpha,Customer,0100"),
    });
    await press("Import 1 party");
    assert.equal(
      await p.evaluate(
        () => JSON.parse(localStorage.books).parties.at(-1).phone,
      ),
      "0100",
    );
    console.log("Excel OK");
  } finally {
    await browser.close();
  }
})();
