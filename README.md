# Omega Books 1.7 · offline Windows billing preview

## Phase 9 · Checkout and drawer shifts

Back up the company before upgrading. Shift tracking is optional. Earlier transactions stay outside new shifts. There is one software drawer per company. This release does not send hardware commands to a cash drawer.

1. Press Ctrl+G to open Drawer. Enter the opening float in rupees and choose Open shift. The shift stays assigned to that staff login across restarts. Other logins cannot post sales, purchases, returns, receipts, expenses or supplier payments until the shift closes. Only the assigned operator can add or remove float. The owner can close an abandoned shift with a reason.
2. At checkout, press F4 and scan a barcode or type a quantity followed by an asterisk and the exact SKU or barcode, such as 3*1001. Press Enter. Batch and serial checks still apply. Ctrl+1 selects cash, Ctrl+2 UPI and Ctrl+3 card. Each shortcut resets the tender to full payment and clears the previous split. Check the method and verify payment independently before Ctrl+Enter or F9. F8 opens payment without changing the current tender.
3. Choose Customer display in the desktop checkout to open a separate window. The app prefers another monitor if present. Check the screen placement before serving customers. The display shows item quantities, amounts after discounts and tax, GST, total, tender and change or balance. A saved sale stays visible for up to 15 seconds. Leaving checkout clears the sale and signing out closes the window. Use Hide display to turn it off.
4. Record safe drops and replenishments with reasons under Cash out and Cash in. These movements reconcile the drawer only. They do not create ledger transactions. Use the correct accounting documents for other payments. The drawer uses posting order regardless of document date. Net cash includes cash portions of split bills after change, refunds, purchases, receipts, expenses and supplier payments. Manual journals do not affect the drawer.
5. Under Close shift, enter counted cash and review the variance against opening float plus net cash payments and drawer movements. Explain discrepancies before confirming. Select prior shifts for review, print or CSV export. The owner can review every shift. Other operators see their own closing history.

## Phase 8 · Batch and serial control

Back up the company before upgrading. Existing item-level batch and expiry details stay in place until you enable tracking. Review them and copy the correct dates and codes into the register when assigning quantities. Test the process with a sample company first.

1. Open Warehouses → Batches & serials. Select a product, warehouse and tracking method. **The method is permanent across warehouses.** Assign existing stock in portions without changing totals. Enter zero on first setup to enable tracking without assigning units. Assign remaining quantities at each location before counting. Unassigned units cannot be sold or transferred until identified.
2. Enter one batch per line or comma-separated serials, one per whole unit. Serial uniqueness is enforced per product across locations. Expiry is optional. Enter it when first registering a code. A known code retains its original expiry. Use the register to find depleted codes and filter expired or upcoming stock within 30 days. Codes are case-sensitive.
3. Choose available stock at checkout. Dated codes appear earliest first. Use Another batch for additional sales lines. Scan the product barcode first, then enter or select the code separately. Sales and production consumption are blocked after expiry based on the document date. Specify tracked components for manufacturing and codes for returns and transfers. Use the invoice designer to show batch and expiry. Serial numbers appear in line details.
4. Under Stock count, select a location and count one product, batch or serial at a time. Enter 0 or 1 for a serial. Record a reason even for a matching count. Confirm a variance to post an inventory adjustment dated today at current cost. Review the count history and export CSV. Correct errors with a new documented count.
5. Labels prints the product barcode or SKU as Code 128 with name and selling price. Use printable ASCII codes up to 24 characters. Print the A4 sheet at 100% without browser headers. Test alignment and scan a sample before printing a full run. The sheet uses 60 × 32 mm labels, three across and eight rows. Label stock margins must match the preview.

## Phase 7 · Warehouses and price lists

Back up your company before upgrading. Existing stock and earlier movements belong to Main. Compare the Stock tab totals with Inventory before allocating quantities.

1. As owner or manager, open Warehouses and add a uniquely named location. Under Transfers, select the product, source, destination, date and quantity. Add a reference and choose Transfer stock. A transfer moves one product immediately between locations in the same company. To correct a transfer, enter a reverse transfer referencing its number.
2. Use Movements to trace receipts and issues by warehouse. Filter by product or reference and export CSV. Opening quantities entered on item creation are included in stock balances. The movement register lists posted transactions only.
3. Select the warehouse on each bill. A document uses one warehouse, including both inputs and outputs for production. Stock is checked at posting against current quantities. Company-wide average costs remain shared. Internal transfers do not generate tax documents, intercompany sales or accounting entries. Use only for locations within the same registration.
4. In Price lists, select a product, Wholesale or a party, a minimum quantity and a rupee unit price. Save multiple breaks per product. The highest qualifying customer threshold takes priority, then the highest qualifying wholesale threshold, then the standard price. Wholesale applies to walk-ins too. Edit a rate at the same threshold to replace it. Remove the previous rule separately if changing thresholds.
5. In a sale or quotation, scan an item or change its quantity or party to apply rates. Manual line price edits take precedence. Remove and re-add a line to resume automatic pricing. Confirm the original sale rate manually on returns. Posted documents retain their prices.

## Phase 6 · Accounts and GST

Back up your company before upgrading. Reopen the same data folder and compare balances with your previous records. The app builds ledger entries from saved transactions. It cannot infer missing opening balances.

1. Open Accounts as an owner or manager. Select the financial year or date range. Review the trial balance and trace entries to source documents in the ledger. Check cash movements, profit and loss, and the balance sheet. Invoice age counts from issue date. Reconcile advances separately when comparing open invoices with net party balances.
2. Resolve discrepancies before relying on totals. Owners can add accounts and record balanced journals for verified openings or adjustments. Check for amounts already posted from documents to avoid double counting. Reverse incorrect journals to preserve their history. Journals change ledger balances only. Correct quantities, invoice balances and GST register details in their source workflows.
3. In GST, check the source register, HSN/SAC summary, supply details and supplier references. Compare purchases manually with GSTR-2B and record the review result and evidence. Matched purchases still require an eligibility review. Input tax in the books does not establish a credit entitlement.
4. Compare GST control accounts with the registers. Export CSVs for review. GSTR-1 and GSTR-3B views are partial preparation worksheets based on book entries. They do not submit returns or calculate final liability.
5. After reconciliation, the owner can close posting through a selected date. Drafts and kitchen tickets remain available. Reopen the period only for authorized corrections. Cashiers do not see Accounts or GST.

## Phase 5 · Invoice designer

1. Sign in as owner. In Settings, save your business identity and printer choices first. Select Invoice designer. Sample previews do not post transactions. Sample QR codes are non-payment examples.
2. Choose the document and paper. Click a template thumbnail, adjust font size, typeface, accent and margins, then expand Columns & sections. On narrow paper additional fields may appear beneath the item. Kitchen tickets never show prices.
3. Open Company branding to add a logo, signature, footer, bank information and UPI ID. These details apply across the company for new documents. Existing documents retain their saved company information. A sale with an unpaid balance can show a UPI payment QR for the remaining amount.
4. Under Printer & copies, assign a printer or use Ask each time. Choose one to five physical copies and an optional label. Each copy in a run has the same label. Export once for each different label. PDF creates one document.
5. Save defaults or press Ctrl+S before switching paper or document. Each document type remembers its last saved paper and keeps a separate layout per size. Fallback settings apply when there is no saved profile. Layouts can be changed temporarily during reprint. Only owners can persist defaults.
6. Test PDF and physical output. Select the corresponding paper in the Windows printer driver and check its unprintable margins. Very long receipts paginate at 3 metres. With wide tables or large text, inspect amounts and reduce text size or choose landscape as needed. The preview is continuous. PDF shows actual page breaks.

## Phase 4 · Restaurant and POS

1. Enable Restaurant in Settings and choose 1–100 dining tables. Start an order from a free table, Takeaway or Delivery. Enter the guest count and per-item kitchen instructions. F6 holds a draft without issuing a ticket.
2. Ctrl+J saves a kitchen ticket and holds the order. Choose Print in preview to send it to the kitchen printer. Use Restaurant history for reprints. After editing, Ctrl+J issues only additions and cancellations. An instruction change cancels the earlier line and replaces it. Send pending changes before settling. A moved table needs a verbal handoff to the kitchen.
3. Mark orders ready or served and use the arrow button to move an order to a free table. Reopen a table or use F7 to recall held bills. Cancel order requires a reason. If the kitchen already received an order, print the cancellation ticket.
4. Ctrl+L opens Split bill. Choose quantities for one guest and one payment method, then charge that guest. The remainder stays on the table or in Held bills. Repeat as needed, then use F8 for the final bill. Discounts are shared proportionally. A split that changes the rounded total is rejected. Stock changes only for posted quantities.
5. F8 accepts two payment methods on one invoice. Enter the total tendered and the portion included via the second method. For example, on a ₹336 bill, enter ₹336 tendered with ₹100 by card for a ₹236 cash contribution. Reports → Today's closing shows net amounts by method including payments and refunds. It does not reconcile a physical drawer.

## Upgrading

Settle or review held orders before upgrading. Older orders lack kitchen change history and may reissue all items. Back up every real company, close the application and copy the original data folder before installing. Choose the existing program and data folders. The first launch adds an enabled flag to existing staff accounts. Previously recorded receipts remain unallocated. Review those payments before collecting old invoices. Keep the updated data with this version of the application.

## Start here

Run Omega-Books-1.7-Setup-x64.exe on a 64-bit Windows 10 or 11 test PC. Choose a dedicated application folder, then a separate writable local folder for company data and automatic backups. Defaults are %LOCALAPPDATA%\Programs\Omega Books and %LOCALAPPDATA%\Omega Books Data. Use Browse to change either drive. The folders must be separate and cannot contain each other. Reinstalling remembers the paths. A new data folder starts empty and does not migrate records. To reopen existing records, select the folder containing books.sqlite. Uninstall preserves this folder. Check the active location in Settings under Security & data. Installation is per Windows user. Close the app before reinstalling. This unsigned preview has been cross-built on Linux. Windows may flag an unknown publisher. Validate on a test PC before using real business records.

Try Orbit Electronics in Demo. Click the company name at the bottom left, choose Create new company, enter a unique name and owner credentials. Keep your password safe. Each company has a separate set of records within one local SQLite file. Anyone with access to the Windows profile may be able to read these files. Use a protected Windows account and encrypted disk. Demo is open to all users.

1. In Settings enter the seller’s details, tax scheme, GSTIN where applicable, state, price basis and invoice defaults. Select the correct tax treatment for each sale. Regular tax uses the entered rates. Composition and Non-GST suppress GST. Interstate uses IGST. Verify classification, rate, place of supply and rounding with your accountant.
2. In Inventory add items, set unit costs, GST rates, HSN/SAC, barcode, opening stock and optional images. Services skip stock tracking. Export CSV for an Excel-compatible template. Imports add new SKUs only. Save UTF-8 CSV, keep headers, enter prices in rupees and format barcodes as text. Blank tax rates import as zero. Back up first.
3. Add customers and suppliers in Parties. Use named parties for credit. Account balances reflect bills and payments. Open a sale or purchase and choose Settle to record an exact or partial payment. Alternatively select a party in Payments and choose Oldest first, a specific invoice, or On account. Excess on an automatic allocation stays on account. Payments on account affect party balances only. Reports show current invoice status including later payments.
4. Press F2, scan a barcode or type an SKU and press Enter. Demo SKU 1001 costs ₹2,499 plus 18% GST. F3 selects the party. F4 returns to product search. F5 edits quantity. F10 sets a rupee discount. F6 holds the draft and F7 recalls it.
5. F8 opens payment. Leave tendered blank for full payment or record a partial amount. For split tender select the first method, enter total tendered and specify the second method and its portion. Ctrl+Enter posts once. F9 saves and opens print preview. Check totals before posting. Closing an unheld draft can lose it.
6. In preview select paper and design. Ctrl+P prints. PDF saves locally. Match driver paper, margins and orientation to the preview. Use Ask each time until tested. A preset printer may print immediately. If printing fails, reopen the saved document from Reports. Do not post again.
7. Press Ctrl+K to find documents, products and commands. F1 lists shortcuts and lets you reassign function keys and Ctrl combinations. On-screen hints describe defaults. Use Tab and Shift+Tab for fields, arrow keys for results, Enter to select, Esc to close and Ctrl+B to collapse the sidebar.

## Workflows

- Sales and Purchases include quotes, proformas, delivery records, purchase orders and returns. Only actual sales, purchases, returns, adjustments and production change stock. Returns are standalone entries. Check against the original invoice manually.
- Manufacturing uses recipes. Edit the finished item, add components, then post a Production entry with the output quantity and optional wastage. Costs include consumed materials and wastage, with no labour or overhead allocation. Purchases and production update weighted average unit costs. Use Inventory → Adjust stock for corrections. Open an item to review and export the posting history. Stock before recorded movements is inferred. Expiry alerts include expired items and the next 30 days.
- Restaurant opens a table, takeaway or delivery order. Kitchen ticket & hold saves the order and opens a kitchen print preview. Recall the held sale to settle. Reprinting a saved ticket reproduces that ticket.
- Expenses, payments and receipts use the amount field. Use the notes for references. Reports support date ranges and CSV export. Gross profit uses saved unit costs. GST provides document and classification summaries for review only.
- Settings → Manage staff lets the owner add, disable, reactivate, reset passwords and switch roles for staff in a real company. Each user can change their own password. Managers can change operating records. Cashiers can post sales, quotations and kitchen orders and hold drafts. These controls do not isolate local files or hide reports.
- Owner backup exports the current company's records to unencrypted JSON. Store it securely off the computer. Restore replaces the matching company’s records. Users and audit logs remain in SQLite. Test restores first in an isolated Windows profile with the same original company name. Automatic pre-write daily SQLite snapshots keep the latest 14 dates in the selected data folder. These include all companies and staff credentials. Uninstall leaves business data in place.

## Preview limits

Use test data until Windows, printer, backup, security and statutory checks are complete. No GST filing, automated rate validation, IRN registration, signed QR or e-way bill generation. The optional external IRN flag only blocks sales to customers with a GSTIN. Check legal obligations independently. UPI QR encodes payment instructions only. Verify funds separately. Financial statements are drafts for management review. No statutory certification, payroll or online sync.

New Manufacturer and Restaurant companies start with the matching module enabled. Owners can enable both under Settings. Existing companies retain both by default. Batch, expiry and warehouse are item attributes, without lot or transfer ledgers. No separate wholesale price lists, equal-share splits or retrospective allocation of advances. Templates use structured controls and do not support drag-and-drop positioning. No native XLSX, 50,000-item performance guarantee or statutory certification. Records use transactional JSON snapshots per company in SQLite. Large datasets and many images may slow saving.

## Developer notes

Use Node 24, npm ci, npm run build, npm run check and npm test. Start with Electron 41.5.0 pointing at app/. desktop.cjs runs an isolated Linux Electron test with the runtime in /tmp/e and an X display. test.cjs, drawer.test.cjs, tracking.test.cjs, warehouse.test.cjs, accounts.test.cjs and print.test.cjs expect a static server on 127.0.0.1:8844 serving app/ and /usr/bin/chromium. PDF tests require Poppler. Browser mode uses disposable local storage for UI testing only.

For Windows packaging, extract the official Electron 41.5.0 win32-x64 runtime to a clean directory, verify SHA256 80ca17147647872ddf2c5322e7aad198b67ab179954998eebc295316861ecd51, run node brand.mjs RUNTIME_DIRECTORY, then node manifest.mjs RUNTIME_DIRECTORY and makensis -DRUNTIME=RUNTIME_DIRECTORY setup.nsi on Linux with NSIS 3.11. The custom icon source is app/mark.svg. Microsoft Fluent Emoji illustrations and bundled dependency licenses are included in app/.
