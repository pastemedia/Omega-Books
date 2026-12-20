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
    await p.keyboard.press("Control+i");
    await p
      .getByText(
        "Version " + require("./app/package.json").version + " · Preview",
      )
      .waitFor();
    await p.keyboard.press("Escape");
    await p.click(".company");
    await p.waitForTimeout(150);
    await p.selectOption("dialog select", "+");
    await p.locator("dialog input").nth(0).fill("Acme");
    await p.fill("input[type=password]", "secret77");
    await p.click("#submit");
    await p.waitForTimeout(250);
    await p.waitForSelector('.company:has-text("Acme")');
    assert.equal(
      await p.locator('aside button:has-text("Restaurant")').count(),
      0,
    );
    await p.click('aside button:has-text("Settings")');
    await p.getByLabel("Restaurant module").check();
    await p.getByLabel("GSTIN", { exact: true }).fill("14AAAAA0000A1Z9");
    await p.click("#submit");
    await p.waitForSelector('aside button:has-text("Restaurant")');
    await p.click('aside button:has-text("GST")');
    await p.getByRole("button", { name: "NIC Direct", exact: true }).click();
    await p.getByLabel("Generate IRN URL").waitFor();
    await p.getByLabel("Generate EWB URL").waitFor();
    assert.equal(
      await p.getByLabel("NIC environment").first().inputValue(),
      "Test",
    );
    await p.screenshot({ path: "/tmp/nic26.png" });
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
    await p.keyboard.press("Control+g");
    await p.getByLabel("Opening float (₹)").waitFor();
    await p.getByRole("button", { name: "Back to checkout" }).click();
    const screenReady = app.waitForEvent("window", { timeout: 5000 });
    await p.getByRole("button", { name: "Customer display" }).click();
    const customer = await screenReady;
    customer.setDefaultTimeout(4000);
    await customer.getByText("Welcome").waitFor();
    await p.click(".product");
    await customer.getByText(/× Test/).waitFor();
    assert.equal(
      await customer.evaluate(() => typeof window.desk),
      "undefined",
    );
    await customer.screenshot({ path: "/tmp/customer.png" });
    await p.waitForSelector(".line");
    await p.keyboard.press("F9");
    await p.waitForTimeout(350);
    await p.waitForSelector(".invoice");
    await customer.getByText("Thank you").waitFor();
    await customer.close();
    const pdfFile = dir + "/test.pdf";
    await app.evaluate(({ dialog, BrowserWindow }, file) => {
      dialog.showSaveDialogSync = () => file;
      const wc = BrowserWindow.getAllWindows()[0].webContents;
      wc.print = (options, done) => {
        globalThis.capturedPrint = options;
        done(true);
      };
    }, pdfFile);
    await p.click('button:has-text("PDF")');
    await p.waitForFunction(() => true);
    for (let n = 0; n < 80 && !fs.existsSync(pdfFile); n++)
      await p.waitForTimeout(80);
    assert(fs.statSync(pdfFile).size > 2000);
    assert(
      require("node:child_process")
        .execFileSync("pdftotext", [pdfFile, "-"])
        .toString()
        .includes("INV-"),
    );
    await p.getByLabel("Paper", { exact: true }).selectOption("A5 landscape");
    await p.click('summary:has-text("Printer & copies")');
    await p.getByLabel("Print copies", { exact: true }).selectOption("3");
    await p.keyboard.press("Control+p");
    await p.waitForTimeout(300);
    const opts = await app.evaluate(() => globalThis.capturedPrint);
    assert.equal(opts.copies, 3);
    assert.equal(opts.landscape, true);
    assert.deepEqual(opts.pageSize, { width: 148000, height: 210000 });
    await p.click('button:has-text("Save defaults")');
    await p.waitForSelector("dialog", { state: "detached" });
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
    assert.equal(data.settings.printProfiles.Sale.defaultPaper, "A5 landscape");
    assert.equal(data.docs[0].settings.printProfiles, undefined);
    assert.equal(data.items[0].stock, 9);
    assert.equal(data.docs[0].total, 11800);
    const file = dir + "/snapshot.json";
    await app.evaluate(({ dialog }, f) => {
      dialog.showSaveDialogSync = () => f;
      dialog.showOpenDialogSync = () => [f];
      dialog.showMessageBoxSync = () => 1;
    }, file);
    const call = (...args) => p.evaluate((a) => window.desk(...a), args);
    assert.equal(await call("backup"), true);
    assert.equal((await call("verify")).checked, true);
    const schedule = await call("schedule", 1);
    assert.ok(schedule.last);
    assert.equal(fs.readdirSync(schedule.folder).length, 1);
    assert.equal((await call("schedule", 0)).hours, 0);
    assert.equal(JSON.parse(fs.readFileSync(file)).docs[0].total, 11800);
    await call("staff", "Clerk", "testing77", "Cashier");
    await assert.rejects(call("staff", "Other", "testing77", "Owner"));
    await call("access", "Clerk", "Manager", false);
    await assert.rejects(call("open", "Acme", "Clerk", "testing77"));
    await call("open", "Acme", "Owner", "secret77");
    await call("access", "Clerk", "Cashier", true, "changed123");
    await assert.rejects(call("open", "Acme", "Clerk", "testing77"));
    await call("open", "Acme", "Clerk", "changed123");
    await call("password", "changed123", "testing77");
    await assert.rejects(call("open", "Acme", "Clerk", "wrong"));
    const clerk = await call("open", "Acme", "Clerk", "testing77");
    assert.equal(clerk.role, "Cashier");
    await assert.rejects(call("backup"));
    await assert.rejects(
      call("nicStatus", { environment: "Live", service: "IRP" }),
      /owner/,
    );
    await assert.rejects(call("schedule", 1));
    await assert.rejects(
      call("finance", data.rev, { type: "lock", date: "2025-05-01" }),
    );
    await assert.rejects(
      call("save", { ...data, rev: data.rev + 1, items: [] }, "Inventory"),
    );
    await call("open", "Acme", "Owner", "secret77");
    const part = { ...data.items[0], cost: 250 };
    const finished = {
      ...part,
      id: "finished",
      stock: 0,
      name: "Assembly",
      bom: [{ id: part.id, qty: 2 }],
    };
    const company = { ...data, rev: data.rev + 1, items: [part, finished] };
    await call("save", company, "Inventory");
    const { post, blank } = require("./app/logic.cjs");
    const order = post(company, {
      ...blank("Production"),
      lines: [{ ...finished, qty: 2 }],
    });
    order.rev++;
    await call("save", order, "Production");
    assert.equal(order.items[1].cost, 500);
    assert.equal(order.items[0].stock, 5);
    const held = { ...blank(), table: "Table 2", lines: [{ ...part, qty: 3 }] };
    const sent = await call("order", order.rev, {
      type: "ticket",
      order: held,
    });
    assert.equal(sent.docs[0].kind, "KOT");
    const partial = await call("order", sent.rev, {
      type: "split",
      order: sent.held[0],
      counts: { [part.id]: 1 },
      method: "Cash",
    });
    assert.equal(partial.items[0].stock, 4);
    await assert.rejects(
      call("order", sent.rev, {
        type: "split",
        order: sent.held[0],
        counts: { [part.id]: 1 },
        method: "Cash",
      }),
    );
    const reopened = await call("open", "Acme", "Owner", "secret77");
    assert.equal(reopened.data.held[0].lines[0].qty, 2);
    const enabled = {
      ...reopened.data,
      rev: reopened.data.rev + 1,
      settings: { ...reopened.data.settings, manufacturing: true },
    };
    await call("save", enabled, "Settings");
    const day = blank().date;
    const planOp = {
      type: "plan",
      date: day,
      item: finished.id,
      site: "",
      qty: 1,
      waste: 0,
    };
    await call("open", "Acme", "Clerk", "testing77");
    await assert.rejects(call("jobs", enabled.rev, planOp));
    await call("open", "Acme", "Owner", "secret77");
    const planned = await call("jobs", enabled.rev, planOp);
    const jobId = planned.jobs[0].id;
    const begin = { type: "start", date: day, id: jobId };
    const started = await call("jobs", planned.rev, begin);
    await assert.rejects(call("jobs", planned.rev, begin));
    const costed = await call("jobs", started.rev, {
      type: "cost",
      date: day,
      id: jobId,
      labour: 250,
      overhead: 50,
      note: "Setup",
    });
    assert.equal(
      (await call("open", "Acme", "Owner", "secret77")).data.jobs[0].wip,
      800,
    );
    const completed = await call("jobs", costed.rev, {
      type: "finish",
      date: day,
      id: jobId,
      qty: 1,
      checked: true,
    });
    assert.equal(completed.jobs[0].absorbed, 800);
    assert.equal(completed.items[1].cost, 600);
    const original = fs.readFileSync(file, "utf8");
    fs.writeFileSync(
      file,
      JSON.stringify({ ...JSON.parse(original), backupCompany: "Wrong" }),
    );
    await assert.rejects(call("restore"));
    await assert.rejects(call("verify"), /checksum/);
    fs.writeFileSync(file, original);
    const restored = await call("restore");
    assert.equal(restored.items[0].stock, 9);
    assert.equal((await call("log"))[0].action, "Restored");
    assert(fs.readdirSync(folder).some((name) => name.startsWith("daily-")));
    assert.equal(await call("location"), folder);
    const operation = {
      type: "journal",
      date: "2026-04-01",
      note: "Opening",
      lines: [
        { account: "Bank", amount: 100000 },
        { account: "Capital", amount: -100000 },
      ],
    };
    const journal = await call("finance", restored.rev, operation);
    assert.equal(journal.finance.entries[0].user, "Owner");
    await assert.rejects(call("finance", restored.rev, operation));
    await assert.rejects(
      call(
        "save",
        { ...journal, rev: journal.rev + 1, finance: {} },
        "Settings",
      ),
    );
    await call("backup");
    await call("finance", journal.rev, {
      type: "reverse",
      no: "JV-00001",
      date: "2026-04-02",
      note: "Correction",
    });
    const after = await call("restore");
    assert.equal(after.finance.entries.length, 1);
    assert.equal(
      (await call("open", "Acme", "Owner", "secret77")).data.finance.entries
        .length,
      1,
    );
    const { distribute } = require("./app/logic.cjs");
    const addSite = { type: "site", name: "Branch" };
    const branch = distribute(after, addSite);
    branch.rev++;
    await call("save", branch, "Distribution", addSite);
    const move = {
      type: "transfer",
      item: part.id,
      from: "",
      to: "W1",
      date: blank().date,
      qty: 1,
    };
    const moved = distribute(branch, move);
    moved.rev++;
    await assert.rejects(
      call("save", moved, "Distribution", { ...move, qty: 2 }),
    );
    await call("save", moved, "Distribution", move);
    assert.equal(
      (await call("open", "Acme", "Owner", "secret77")).data.items[0].locations
        .W1,
      1,
    );
    let current = moved;
    for (const action of [
      { type: "track", mode: "Batch", qty: 1 },
      {
        type: "count",
        id: "c1",
        time: Date.now(),
        qty: 0,
        note: "Stock check",
      },
    ]) {
      const op = {
        ...action,
        item: part.id,
        site: "W1",
        batch: "L1",
        date: blank().date,
      };
      current = distribute(current, op);
      current.rev++;
      await call("save", current, "Distribution", op);
    }
    assert.equal(
      (await call("open", "Acme", "Owner", "secret77")).data.distribution
        .counts[0].delta,
      -1,
    );
    const opened = await call("shift", current.rev, {
      type: "open",
      amount: 500,
    });
    await assert.rejects(
      call("shift", current.rev, { type: "close", amount: 500 }),
    );
    await call("open", "Acme", "Clerk", "testing77");
    await assert.rejects(
      call("shift", opened.rev, { type: "close", amount: 500, note: "test" }),
    );
    await call("open", "Acme", "Owner", "secret77");
    const done = await call("shift", opened.rev, {
      type: "close",
      amount: 500,
    });
    assert.equal(done.shifts[0].closedBy, "Owner");
    const issue = {
      type: "gift",
      code: "SALE-100",
      amount: 10000,
      method: "Cash",
    };
    const assign = {
      type: "track",
      mode: "Batch",
      site: "",
      item: part.id,
      qty: 1,
      batch: "R2",
      date: blank().date,
    };
    const available = distribute(done, assign);
    available.rev++;
    await call("save", available, "Distribution", assign);
    const issued = await call("rewards", available.rev, issue);
    await call("open", "Acme", "Clerk", "testing77");
    await assert.rejects(
      call("rewards", issued.rev, { ...issue, code: "OTHER" }),
    );
    const redeemed = post(issued, {
      ...blank(),
      giftCode: issue.code,
      lines: [{ ...issued.items[0], batch: "R2", qty: 1, price: 20000 }],
    });
    redeemed.rev++;
    const corrupt = structuredClone(redeemed);
    corrupt.docs[0].reward.gift = 1;
    await assert.rejects(call("save", corrupt, "Sale"));
    await call("save", redeemed, "Sale");
    assert.equal(
      (await call("open", "Acme", "Owner", "secret77")).data.docs[0].reward
        .gift,
      10000,
    );
    const supplier = {
      ...redeemed,
      rev: redeemed.rev + 1,
      parties: [...redeemed.parties, { id: "seller", name: "Supplier" }],
    };
    await call("save", supplier, "Party");
    const po = post(supplier, {
      ...blank("Purchase order"),
      party: "seller",
      lines: [{ ...supplier.items[0], price: 10000, qty: 3 }],
    });
    po.rev++;
    await call("save", po, "Purchase order");
    const authorize = { type: "approve", id: po.docs[0].id };
    await call("open", "Acme", "Clerk", "testing77");
    await assert.rejects(call("buying", po.rev, authorize));
    await call("open", "Acme", "Owner", "secret77");
    const approved = await call("buying", po.rev, authorize);
    const receive = {
      type: "receive",
      id: authorize.id,
      rows: [{ qty: 2, batch: "PO1" }],
      date: blank().date,
    };
    const receipt = await call("buying", approved.rev, receive);
    await assert.rejects(call("buying", approved.rev, receive));
    const billed = await call("buying", receipt.rev, {
      type: "bill",
      id: receipt.docs[0].id,
      ref: "Vendor1",
      date: blank().date,
    });
    assert.equal(billed.items[0].stock, po.items[0].stock + 2);
    assert.equal(
      (await call("open", "Acme", "Owner", "secret77")).data.docs[0].receiptId,
      receipt.docs[0].id,
    );
    const so = post(billed, {
      ...blank("Sales order"),
      party: "seller",
      lines: [{ ...billed.items[0], price: 10000, qty: 2 }],
    });
    so.rev++;
    await call("save", so, "Sales order");
    const dispatch = {
      type: "dispatch",
      id: so.docs[0].id,
      rows: [{ qty: 1, batch: "PO1" }],
      date: blank().date,
    };
    await call("open", "Acme", "Clerk", "testing77");
    await assert.rejects(call("fulfil", so.rev, dispatch));
    await call("open", "Acme", "Owner", "secret77");
    const shipped = await call("fulfil", so.rev, dispatch);
    await assert.rejects(call("fulfil", so.rev, dispatch));
    const latest = (await call("open", "Acme", "Owner", "secret77")).data;
    assert.equal(latest.docs[1].invoiceId, shipped.docs[0].id);
    assert.equal(latest.items[0].stock, so.items[0].stock - 1);
    const bankSaved = await call("finance", latest.rev, {
      type: "bank",
      action: "account",
      name: "Business bank",
    });
    assert.equal(bankSaved.finance.accounts.at(-1).bank, true);
    assert.equal(
      (
        await call("open", "Acme", "Owner", "secret77")
      ).data.finance.accounts.at(-1).name,
      "Business bank",
    );
    console.log("Desktop OK", folder);
  } finally {
    await app.close();
  }
})();
