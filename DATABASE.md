# Omega Books 2.9 database guide

## Upgrade safely

1. Close every instance. Copy the full data folder to protected storage. Test with a second local copy on a Windows test PC before switching over. Allow space for a complete pre-upgrade database, the new records and indexes, rollback journal and daily backups.
2. Select the copied folder containing books.sqlite in setup. First launch creates a before-upgrade-<timestamp>.sqlite snapshot in that folder. The migration runs in one transaction and reconstructs each company for comparison with its original JSON. Missing IDs, duplicate keys, duplicate document numbers or a mismatch can stop the upgrade. Preserve all files and investigate the source records before retrying.
3. Check company logins, stock, recent invoices, outstanding amounts, tax reports and backup exports. Protect the snapshots as confidential business data. Keep a separate off-device backup.
4. To roll back before entering new data, close the app, preserve the upgraded folder and point the previous installer at a separate copy of the original data folder. Alternatively copy the pre-upgrade snapshot as books.sqlite into a new empty data folder. Never mix database journal files from different copies. Returning to a snapshot omits subsequent transactions. Reconcile later activity and NIC submissions before resuming billing.

## Layout and write path

SQLite application ID 1330463299 and user version 1 distinguish this format. The books row keeps company settings, optional modules and a revision. The records table holds one JSON row per document, product, party and held bill. Keys include company, register and typed ID. Reverse positions preserve display order without renumbering history on invoice insertion. Indexes cover register order, unique document number, kind and date, party and date, pending NIC drafts and company audit logs.

Standard desktop sales send a draft and expected revision to the main process. It checks the shift and table, computes the invoice with the posting engine and validates the voucher. A single immediate transaction checks the revision, inserts the invoice, updates changed products and held bills, records the audit entry and checks NIC reservations. A failure invalidates the in-memory snapshot and rolls back the transaction. Other workflows compare register rows and update changed records. Restore replaces the selected company's registers inside the transaction. JSON backups retain the existing company format.

## Measurement and limits

Run npm run build, npm test and node database-benchmark.cjs using Node 24. On the Linux build machine, a synthetic company with 50,000 products and 10,000 invoices took a median 111.35 ms to serialize and replace the full company versus 4.56 ms for the incremental write. Nine timed one-line sales followed one warm-up. Each incremental save touched three company rows including revision, invoice and product. Reopened data matched the full JSON baseline. This test excludes invoice calculation, UI, audit, printing and daily snapshots. Results vary with hardware and workload.

This remains a local single-writer desktop application. Keep the live database on local storage. Opening a company, reporting, many non-sale requests and exports still use full in-memory snapshots. Checkout still scans products and some history. Optional modules including finance remain in the company header. Large migrations and daily snapshots can temporarily block the UI. Future scaling work includes paginated history, separate ledger rows and background reporting. Browser demo storage is unchanged.
