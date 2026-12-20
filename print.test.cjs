const { chromium } = require("playwright-core");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  { execFileSync } = require("node:child_process");
const out = "/tmp/print13";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 940 } });
    p.setDefaultTimeout(4000);
    p.on("pageerror", (e) => {
      console.error(e);
      process.exitCode = 1;
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    await p.goto("http://127.0.0.1:8844");
    const choose = (label, value) =>
      p
        .locator(".tools")
        .getByLabel(label, { exact: true })
        .selectOption(value);
    const open = async () => {
      await p.click('aside button:has-text("Settings")');
      await p.click('button:has-text("Invoice designer")');
      await p.waitForSelector(".invoice");
    };
    async function pdf(name, match) {
      await p.waitForTimeout(150);
      const f = out + "/" + name + ".pdf";
      await p.pdf({ path: f, preferCSSPageSize: true, printBackground: true });
      const txt = execFileSync("pdftotext", ["-layout", f, "-"]).toString();
      console.log(
        name,
        txt.split("\f").length - 1,
        await p
          .locator(".invoice")
          .evaluate((n) => [n.scrollWidth, n.clientWidth, n.scrollHeight]),
        txt.includes(match),
      );
      assert(txt.includes(match));
      if (!["Pagination", "Long roll"].includes(name))
        assert.equal(txt.split("\f").length - 1, 1);
      const bounds = execFileSync("pdftotext", ["-bbox", f, "-"]).toString();
      for (const page of bounds.split('<page width="').slice(1)) {
        const w = parseFloat(page);
        for (const n of page.matchAll(/xMax="([0-9.]+)"/g))
          assert(+n[1] <= w + 1, "Text overflow " + name);
      }
      return txt;
    }
    await open();
    await choose("Template", "Modern");
    await p.click('summary:has-text("Company branding")');
    await p
      .locator(".tools input[type=file]")
      .first()
      .setInputFiles("Omega-Books.png");
    await p.waitForSelector(".invoice img");
    await p
      .locator(".tools")
      .getByLabel("Footer text")
      .fill("Thank you for shopping with us.");
    await p.locator(".tools").getByLabel("UPI ID").fill("sample@upi");
    await p.click('summary:has-text("Company branding")');
    await p.locator(".tools").evaluate((el) => (el.scrollTop = 0));
    await p.mouse.move(0, 0);
    await p.waitForTimeout(350);
    await p.screenshot({ path: out + "/Designer.png" });
    await pdf("Modern-A4", "SAMPLE-001");
    await p.click('summary:has-text("Columns")');
    await p.getByLabel("Tax amount", { exact: true }).check();
    await p.getByLabel("Discount", { exact: true }).check();
    await p.click('summary:has-text("Printer & copies")');
    await choose("Copy label", "Office copy");
    await p.click('button:has-text("Save defaults")');
    await p.waitForSelector("dialog", { state: "detached" });
    await p.reload();
    await open();
    assert.equal(
      await p
        .locator(".tools")
        .getByLabel("Template", { exact: true })
        .inputValue(),
      "Modern",
    );
    assert(
      await p
        .locator(".invoice")
        .innerText()
        .then((t) => t.toLowerCase().includes("office copy")),
    );
    for (const [size, theme] of [
      ["A4", "Classic GST"],
      ["A5", "Minimal"],
      ["A4 landscape", "Compact"],
      ["A5 landscape", "Premium"],
      ["80 mm", "Restaurant"],
      ["58 mm", "Retail POS"],
    ]) {
      await choose("Paper", size);
      await choose("Template", theme);
      await pdf(size, "SAMPLE-001");
    }
    await choose("Document", "KOT");
    const txt = await pdf("Kitchen", "Studio headphones");
    assert(!txt.includes("₹") && !txt.includes("Total"));
    await p.keyboard.press("Escape");
    await p.evaluate(() => {
      const db = JSON.parse(localStorage.books);
      const d = db.docs[0];
      d.lines = Array.from({ length: 95 }, (_, j) => ({
        ...d.lines[0],
        name: "Merchandise " + (j + 1),
        sku: "SKU-XXXX",
        hsn: "11223344",
      }));
      d.no = "SAMPLE-095";
      d.sample = true;
      for (const key of [
        "total",
        "subtotal",
        "net",
        "tax",
        "cgst",
        "sgst",
        "paid",
      ])
        d[key] *= 95;
      db.docs = [d];
      localStorage.books = JSON.stringify(db);
    });
    await p.reload();
    await p.click("tbody tr");
    await p.waitForSelector(".invoice");
    await choose("Paper", "A5");
    const long = await pdf("Pagination", "Merchandise 95");
    assert(long.includes("Merchandise 1") && long.includes("Total"));
    assert.equal(long.match(/Merchandise /g).length, 95);
    for (const page of long
      .split("\f")
      .filter((t) => t.includes("Merchandise")))
      assert(page.includes("HSN / SAC"));
    await choose("Paper", "58 mm");
    await pdf("Long roll", "Merchandise 95");
    await p.keyboard.press("Escape");
    await open();
    await p.click('summary:has-text("Company branding")');
    await p.getByLabel("Business tagline").fill("Sound and accessories");
    await p.getByLabel("Phone, email or website").fill("shop@example.com");
    await p.click('summary:has-text("Company branding")');
    await p.click('summary:has-text("Layout & labels")');
    await choose("Table rules", "Grid");
    await choose("Header layout", "Reversed");
    await choose("Column order", "Quantity first");
    await p.getByLabel("Item heading").fill("Product");
    await p.getByLabel("Closing message").fill("Thank you for visiting");
    await p.getByLabel("Preview zoom").selectOption("75%");
    const branded = await pdf("Branded-A4", "Product");
    assert(
      branded.includes("shop@example.com") &&
        branded.includes("Thank you for visiting"),
    );
    await p.getByLabel("Preview zoom").selectOption("Fit");
    await choose("Paper", "A5");
    await choose("Copy style from", "A4");
    await choose("Row spacing", "Tight");
    await choose("Header layout", "Centered");
    await pdf("Branded-A5", "Sound and accessories");
    await choose("Paper", "58 mm");
    await choose("Template", "Retail POS");
    await p.getByLabel("Black & white").check();
    await p.getByLabel("Closing message").fill("See you soon");
    await pdf("Branded-58mm", "See you soon");
    await choose("Paper", "A4");
    assert.equal(await p.getByLabel("Item heading").inputValue(), "Product");
    await p.locator(".tools").evaluate((n) => (n.scrollTop = 410));
    await p.screenshot({ path: out + "/Studio24.png" });
    await p.keyboard.press("Control+s");
    await p.waitForSelector("dialog", { state: "detached" });
    await p.reload();
    await open();
    const profiles = await p.evaluate(
      () => JSON.parse(localStorage.books).settings.printProfiles.Sale,
    );
    assert.equal(profiles.defaultPaper, "A4");
    assert.equal(profiles.sizes["58 mm"].monochrome, true);
    assert.equal(profiles.sizes.A5.spacing, "Tight");
    assert.equal(profiles.sizes.A4.columnOrder, "Quantity first");
  } finally {
    await b.close();
  }
})();
