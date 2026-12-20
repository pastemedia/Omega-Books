const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite"),
  { _electron } = require("playwright-core");
const { fresh } = require("./app/logic.cjs");
test("version 1.0 accounts and data survive upgrade and restart", async () => {
  const dir = fs.mkdtempSync("/tmp/ob-migration-");
  const db = new DatabaseSync(path.join(dir, "books.sqlite"));
  db.exec(
    "CREATE TABLE books(id TEXT PRIMARY KEY,data TEXT);CREATE TABLE users(company TEXT,name TEXT,salt TEXT,hash TEXT,role TEXT,PRIMARY KEY(company,name))",
  );
  const original = fresh("Old books", true);
  db.prepare("insert into books values(?,?)").run(
    "Old books",
    JSON.stringify(original),
  );
  db.prepare("insert into users values(?,?,?,?,?)").run(
    "Old books",
    "Owner",
    "test",
    crypto.scryptSync("test123", "test", 64).toString("hex"),
    "Owner",
  );
  db.close();
  for (let i = 0; i < 2; i++) {
    const app = await _electron.launch({
      executablePath: "/tmp/e/electron",
      args: [
        "--no-sandbox",
        "--disable-gpu",
        "--user-data-dir=" + dir,
        __dirname + "/app",
      ],
      timeout: 10000,
    });
    try {
      const p = await app.firstWindow();
      await p.waitForSelector("input[type=password]", { timeout: 4000 });
      const migrated = await p.evaluate(() =>
        window.desk("open", "Old books", "Owner", "test123"),
      );
      assert.equal(migrated.role, "Owner");
      assert.deepEqual(migrated.data, JSON.parse(JSON.stringify(original)));
    } finally {
      await app.close();
    }
  }
});
