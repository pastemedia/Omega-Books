# Omega Books 2.8 engineering audit

Baseline bae1072 (2.7). The review covered the application modules, Electron persistence and NIC integration, automated tests, dependency inventory, print output and packaging. Generated bundles were rebuilt from source. This was a risk-based engineering review. It does not certify statutory compliance, security or production readiness.

## Remaining release risks

1. **High · NIC reconciliation.** A lost response after government issuance can leave the local sale unposted. The request stays blocked locally. Check NIC before further action. Never release an issued request. Recovery needs an authenticated lookup and a way to reconcile a confirmed result to the reserved document. The request journal is local to SQLite and does not travel in company JSON backups. Coordinate restores and avoid parallel issuance from different installations.
2. **High · External validation.** NIC signed responses are matched to invoice identity and value but signatures are not independently verified. Tests use simulated responses. Check NIC test endpoints, keys, IP authorization, printed QR readability and GSTR-1 utility acceptance with approved test records before production use.
3. **High · Data protection.** SQLite and company JSON contain sensitive plaintext records. Backup checksums catch accidental corruption. Restrict folder access, use encrypted storage, retain an off-device backup and rehearse restores. Windows credential protection, upgrade, uninstallation and physical printer behavior need native validation.
4. **Medium · Scale.** Each desktop commit still serializes a complete company snapshot. Large logos, invoice histories and unbounded report tables can dominate disk and rendering costs. The next architecture change should benchmark end-to-end saves, then migrate to incremental database writes and paged reports with a tested rollback path.
5. **Medium · Packaging.** The Windows installer is unsigned. Verify code signing and dependency provenance before general distribution. npm audit found no known advisories in the installed dependency tree. This excludes the separately supplied Electron runtime.

## Changes verified

- Document, journal, work order and transfer numbering follows the largest numeric suffix within each series. A missing document can no longer make a count-based sequence reuse an existing number.
- Restore and backup verification check duplicate accounts and journals, GST references, statement sources, missing bank entries, sign mismatches and overallocated matches. Correct flagged records in the originating company before relying on an export. Bank CSV files combining signed amounts with debit or credit columns now require one unambiguous format.
- The NIC service checks linked operations for prior or unresolved requests. A combined request cannot reissue an existing e-way bill. No live requests were made.
- PDFs are flushed to a temporary sibling file and renamed after the complete write. The earlier desktop test saw a zero-byte file before completion. Two consecutive runs passed after the change.
- Product search, daily sales, party totals, order progress, advances, supplier prices, serial lookups and return matching use precomputed or grouped lookups. Posting clones inventory items on first write, preserving the original state if a later line fails.

## Measurements

Node 24.22.3 on Linux. Each cell is the median of five measured calls after one warm-up. Shared CPU load affects absolute times. The two builds returned matching benchmark checksums.

| Synthetic workload | 2.7 | 2.8 |
| --- | ---: | ---: |
| Reorder, 1,500 items and 3,000 purchases | 67.62 ms | 5.05 ms |
| Collections, 5,000 sales and follow-ups | 174.88 ms | 7.23 ms |
| Dispatch progress, 1,200 lines | 54.67 ms | 0.51 ms |
| Single-line post, last of 50,000 items | 5.94 ms | 1.48 ms |

Run npm run build followed by npm run benchmark. For comparison, run node benchmark.cjs /absolute/path/to/previous-logic.cjs. Measurements exclude UI rendering, IPC, SQLite writes and printing.

## Verification

TypeScript check, 74 model, finance and NIC tests, 13 Chromium workflow suites, two packaged Linux Electron tests and the version 1.0 upgrade test passed. A separate 1,000-document synthetic comparison matched posted documents, inventory, ledgers, reorder plans, collections and GST output across builds after normalizing timestamps. The GST comparison included validation errors. Dedicated GST tests cover valid synthetic exports. The regression scripts exercise POS, orders, manufacturing, banking, accounts, rewards, drawer, tracking, warehouses, Excel migration, GST and print layouts.
