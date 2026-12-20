# Omega Books 3.0 · offline Windows billing preview

## Phase 22 · Multi-user LAN access

Install the same release on each PC. On the host, open the company as Owner and use Settings → LAN access. Staff can select Join LAN from the company switcher. See [LAN setup and troubleshooting](LAN.md) before sharing. Only the host opens the shared company database.

## Phase 21 · Incremental SQLite storage

Close Omega Books and copy the entire data folder before upgrading. Test first with a separate copy. Opening a legacy database creates a pre-upgrade snapshot and migrates all companies. See [database upgrade and performance](DATABASE.md) for recovery instructions, measured results and scaling limits.

## Phase 20 · Performance and data integrity

Back up before updating. See [the audit report](AUDIT.md) for results, remaining risks and benchmark instructions. This release strengthens numbering, backup validation, NIC duplicate checks and PDF saving. Bank statements should use either signed Amount or separate Debit and Credit columns.

## Phase 19 · GSTR-1 reference format

Open GST → JSON exports, select the full reporting month and leave Export document on GSTR-1. The default GST3.2.4 format follows the supplied example. Previous Omega format remains available. The version and literal "hash" placeholder come from the example. They do not establish acceptance by a government portal.

1. Review the sales and credit notes. The exporter groups B2B, B2CL, B2CS and registered credit notes. It uses typ for B2CS and omits local tax amounts for B2CL. Separate B2B and B2C HSN summaries use the first item name in each HSN, unit and rate group as the description. Verify those descriptions.
2. Expand Nil, exempt, non-GST and e-commerce supplies. Select a whole invoice and classify a zero-rate document as nil-rated, exempt or non-GST. Mixed invoices and zero-rate credits need separate review. Unclassified zero-rate lines block the export.
3. For a taxable sale through an operator collecting TCS, select E-commerce operator and enter its GSTIN. The operator summary is supplementary. Do not add it again to turnover. Review operator credits separately. Selections are temporary and reset when the month changes or the panel closes.
4. Inspect the JSON. Empty categories are omitted. Invoice series are derived from recorded documents only. Verify cancellations and unrecorded series independently. The generated example contains synthetic records for testing only. Validate any real draft with the applicable official utility before uploading.

## Phase 18 · NIC Direct generation preview

Direct generation is an online, owner-only operation. Offline billing and JSON preparation remain available. This build has been tested with simulated responses. NIC sandbox and production acceptance, Windows secure storage and printed QR readability still need verification. No live documents were submitted during development.

### Connect NIC

1. Back up and sign in to a real company as Owner. Save the correct GSTIN in Settings. For sandbox testing, use a separate company with a NIC test GSTIN, synthetic sales and test credentials. Do not send actual customer records to the sandbox.
2. Open GST → NIC Direct → Connection settings. Each service has separate Sandbox and Live profiles. IRP handles IRN, IRN with transport, and EWB by IRN. EWB handles standalone outward road movements.
3. Enter the exact full NIC HTTPS URLs for authentication and generation, client ID and secret, API username and API password. Include the IRP e-way by IRN URL when using that route. Use only endpoints supplied by NIC for the selected environment. If applicable, confirm the public IP is authorized. The app accepts NIC and GST government hosts, checking for test environment markers in the URL.
4. Select the matching NIC encryption public key or public certificate in PEM format. Do not select a private key. Credentials are encrypted through Electron safeStorage in the OS user profile and excluded from company backups. Saving a profile checks its format locally. It does not authenticate until you submit a request. Disconnect removes that local profile.
5. Test a synthetic transaction before configuring Live. The app defaults to Sandbox. Confirm the GSTIN, recipient, amount, endpoint and environment in the confirmation dialog. Sandbox results do not post sales or update company records.

### Generate from Omega Books

- For a new registered sale, complete checkout details including place of supply, then choose Payment → E-invoice · NIC / JSON. Enter addresses, cities and PINs. Select E-invoice or E-invoice + transport. Review and confirm the direct request. The app rechecks the sale and reserves its number on live submission. A successful IRN posts the sale, movements and response together. The mandatory IRN setting still blocks ordinary checkout for registered sales.
- For an existing invoice, select the month and sale in GST → NIC Direct. Choose E-invoice, E-way bill, or E-invoice + transport. With an existing IRN, E-way bill uses the IRP route. Review distance in kilometres, vehicle number and vehicle type. Generation is limited to the domestic supply cases described below. There is no background submission or automatic retry.
- Check the returned references and validity before dispatch. IRN success can occur without an e-way number. Verify the transport status in NIC first. Reopen the invoice to print the returned IRN, acknowledgement, signed QR and any e-way number. The app compares returned invoice identity and total, but does not independently verify the digital signature. Verify with the official tools.
- If a response is lost, check NIC before taking any further action. Unresolved requests remain in the local SQLite database and block repeat submission. Release only after confirming NIC issued nothing. If NIC issued a document, do not release or resubmit. Reconcile with NIC and your accountant. Existing posted invoices support manual reference recording. Automatic recovery of an issued but unposted sale, cancellation and validity extensions are outside this build. Restoring an old backup does not cancel government records.

### API references

[NIC IRP authentication](https://einv-apisandbox.nic.in/version1.04/authentication.html) · [Generate IRN](https://einv-apisandbox.nic.in/version1.03/generate-irn.html) · [E-way by IRN](https://einv-apisandbox.nic.in/version1.03/ewaybill-generation-irn.html) · [EWB authentication](https://docs.ewaybillgst.gov.in/apidocs/version1.03/authenticationV1.03.html) · [EWB generation](https://docs.ewaybillgst.gov.in/apidocs/version1.03/generate-eway-bill.html)

## Phase 17 · GST JSON preparation

Back up before upgrading. Open GST → JSON exports. These offline drafts have been tested with synthetic records. Current government schemas and live portal acceptance have **not** been verified. Use the applicable official utility to validate and reconcile the files before uploading. Export does not file a return, sign an invoice, register an IRN, generate an e-way number or authorize movement of goods.

### Monthly GSTR-1

Choose a full month from May 2025 onward. This selection is independent of the dates and summary cards above the export panel. Check the seller registration, customer registration, place of supply, HSN/SAC, tax split and quantities in the source documents. Use the state name or two-digit GST state code for place of supply. Download the issue list to investigate blocked records. Correct source records through the appropriate accounting process.

The draft includes regular domestic taxable sales, B2B, B2CS, B2CL, registered sales credit notes, net consumer returns for supported small sales, separate B2B and B2C HSN summaries and recorded sales and credit-note series. The classifier assumes interstate unregistered invoice value above ₹1 lakh is B2CL. Verify the rule and HSN requirements for your filing period. Check the monthly totals against your books and reconcile IRP auto-populated entries before any upload.

Review all omitted or special cases separately. These include nil returns, exempt and zero-rated supplies, exports, SEZ, reverse charge, cess, amendments, debit notes, large unregistered credit notes, e-commerce, advances, other document series and cancellations. Unsupported cases may not be identifiable from stored documents. Do not rely on passing local checks as evidence of completeness. Quarterly filing is outside this workflow.

### E-invoice and e-way bill

Select a sale under Export document. Complete address details, cities and six-digit PINs. Use the actual seller and recipient information. The draft assumes direct dispatch, with the buyer address also serving as the shipping address.

- E-invoice produces a version 1.1 B2B invoice array. E-invoice + transport adds road transport details. Check tax-inclusive pricing, discount allocation, rounding, unit codes, eligibility and registration deadlines with your authorized IRP.
- E-way bill prepares an outward road supply of goods using the bulk draft format. Check destination, vehicle, distance and transporter requirements. Use the IRP route where required. Service-only, mixed goods and services, multi-leg transport and third-party dispatch require separate review.
- For an unposted registered sale, an owner or manager can open Payment → E-invoice · NIC / JSON. The number is provisional. This action reserves nothing, posts nothing and does not bypass the external IRN restriction. Do not register a provisional number. Use NIC Direct above to issue and post a registered sale.
- Owners may record externally issued references against already posted sales. These are manual, audited annotations. A format check cannot authenticate a number. Address and vehicle edits in the export screen apply only to the draft.

Use the [GST portal](https://www.gst.gov.in/), [authorized IRP directory](https://einvoice.gst.gov.in/) and [e-way bill portal](https://ewaybillgst.gov.in/) to verify the applicable process. Store exports securely.

## Phase 16 · Invoice designer

Back up before upgrading. As Owner, open Settings with F12, save your business details and open Invoice designer. Use Tab and arrow keys to navigate. Ctrl+P prints the current preview and Ctrl+S saves all edited layouts. Closing the designer discards unsaved edits.

- In Company branding, add a logo, tagline, contact line, signature, footer and payment details. Branding is shared across new documents. Kitchen tickets omit contact and payment information.
- Switch between documents and paper sizes without losing layout drafts. The paper selected when you save becomes the default for the current document type. Other document types retain their default paper. Revert layout resets only the current paper. Company branding edits remain.
- Layout & labels controls header alignment, logo size, table rules, column order, item and quantity headings, contact visibility and the closing message. Rolls use stacked items. Narrow pages may move tax details under the item description.
- Copy style from another paper to reuse the theme, typeface, accent, logo size, spacing, monochrome, table rules and header alignment. The target keeps its printer, margins, text size and fields. For thermal receipts choose Black & white and review a sample on your actual printer.
- Preview zoom affects the screen only. Choose Tight for compact invoices or Airy for more writing space. Verify page breaks using PDF before printing a large run.

## Phase 15 · Excel migration and backup verification

Back up before upgrading. Sign in as Owner. Migration adds new products, services, customers and suppliers. Use the matching Excel template, or import a UTF-8 CSV. Only the first worksheet is read. Use values, format identifiers and phone numbers as text, and keep the header row. Maximum 5 MB and 10,000 data rows. Use trusted workbooks only.

- Products require name, SKU and price. Prices and costs are rupees with up to two decimal places. Use up to three decimals for stock, YYYY-MM-DD for expiry, and yes or no for service. Services require zero stock.
- Parties require name and type (Customer, Supplier or Both). Credit limit is in rupees. Duplicate product codes, party names and GSTINs block the batch. Export errors, correct the source and reload. Review ignored columns and preview rows before confirming.
- Excel exports contain the template fields only. Use full company backups for transaction history, warehouse allocations, tracking, images and other company details. Review opening balances separately in Accounts.

In Settings → Security & data, select an interval to create an immediate company JSON backup and subsequent hourly, six-hourly, daily or weekly copies. Scheduling defaults to off. The desktop app checks every minute while running and catches up on launch. Refresh status to check the last successful copy or error. The latest 14 scheduled copies per company stay under Scheduled in the data folder. Existing daily SQLite snapshots continue independently.

Use Verify backup to check a company JSON file without changing current data. New backups include a SHA-256 checksum for accidental corruption. Legacy files receive structural checks only. Use trusted backups from the same company. Restore repeats verification and takes a safety snapshot before replacement. Files are unencrypted. Protect the folder and keep a separate off-device copy. Company JSON excludes staff accounts, audit history and schedule settings.

## Phase 14 · Banking

Back up the company before upgrading. Sign in as Owner and open Banking. All activity stays offline. There is no live bank connection or money transmission.

- **Bank accounts** retains Bank for existing entries. Add a unique account name for each additional bank and choose it when recording bank payments. Post opening balances through Accounts.
- **Import CSV** accepts UTF-8 files up to 5 MB and 20,000 rows. Use Date, Description, Reference, Debit and Credit, or replace Debit and Credit with signed Amount (positive for deposits). Use DD/MM/YYYY or YYYY-MM-DD and up to two decimal places. Check the selected account and preview before importing. The importer skips existing occurrences with the same date, amount, reference and description. It retains additional repeated occurrences. Keep original statements separately. Imports are append-only and never post vouchers.
- **Reconcile** shows the expected statement balance as the book balance plus unmatched statement amounts less unmatched book amounts. Use the same cutoff for the statement closing balance. Select a statement row and a same-direction book entry with Enter or click. Reduce the amount for a partial allocation and repeat for grouped deposits. Undo releases the allocation. Closed dates block matching and undo. Record missing fees and interest separately. Review every open item and export the reconciliation before closing.
- **Cheques** tracks received and issued cheques. Resolve a pending cheque once. Clearance posts a receipt or supplier payment on the resolution date, allocated oldest first or as an advance. Bounced and cancelled cheques require a reason and leave balances unchanged.
- **Transfers** records balanced internal journals. Cash transfers during an open shift also update the assigned drawer. **Cash flow** consolidates cash, UPI, cards and bank movements by document for the selected dates. Internal transfers cancel out. This operational report includes settlement accounts and does not classify statutory cash flows.

## Phase 13 · Sales orders and collections

Back up your data before upgrading. Owners and managers can open Fulfilment. Existing standalone delivery challans keep their original behaviour. Check older dispatch records before creating new orders.

1. Choose New sales order or open a quotation or proforma and select Create sales order. Choose a customer and warehouse, enter quantities and prices and optionally set a promised date. Saving an order does not reserve stock, collect payment or post revenue.
2. Under Orders, select an order and enter the quantities actually dispatched. Check available stock, tracked batches or serials, transport details and the invoice due date. Fill remaining selects all quantities still open. Prices come from the order. The order discount is shared across deliveries. Current membership benefits apply at dispatch. Review the amount shown before posting.
3. Dispatch & invoice creates a credit sale and a linked delivery challan in one transaction. Stock and accounting post through the invoice only. In Deliveries, preview the challan or open its invoice for printing. Linked challans cannot be converted again. Use Close remainder with a reason for cancelled quantities. For a standalone challan outside the order workflow, use the original sales screen.
4. Under Advances select New advance. Set the customer and amount and leave Apply payment on On account. Record the payment once. The available list includes unallocated portions of existing customer receipts with allocation records. Select a receipt, application date and open invoice for the same customer. Apply all or part of the available amount. This transfers customer advances to receivables without a new drawer transaction. Reconcile any older receipts missing allocation data manually.
5. Set Payment due on named sales or Invoice due date at dispatch. Ctrl+M opens reminders due for follow-up. The Overview alert appears when follow-ups are due. A scheduled follow-up date takes priority over the invoice due date. Undated invoices are visible in the full list. Check unapplied advances and any returns before using Copy reminder. No messages are sent automatically. Save a contact note and next review date or record payment. Fully settled invoices leave the open list.

## Phase 12 · Manufacturing work orders

Back up your company before upgrading. Owners and managers can use Manufacturing when enabled in Settings. Quick production still handles a single immediate posting. Use work orders for jobs spanning multiple dates, partial output, or conversion costs.

1. In Inventory, edit a stocked finished product and specify its bill of materials. Each component quantity is the amount for one finished unit. Check units and costs before planning.
2. In Manufacturing choose New work order. Select the finished item and warehouse, enter quantity, optional material allowance, due date and a specification reference. The job stores a snapshot of the recipe and estimated material cost. Planning does not reserve stock. Materials combines all planned jobs by warehouse and flags shortages against on-hand stock. Verify usable lots and expiry dates separately.
3. Select a planned job. Confirm each component quantity or enter actual usage with a reason. For tracked items select one batch per component or enter serials. Issue materials & start consumes the components together at their current costs and moves their value into Work in progress. Check before posting. Only unstarted orders can be cancelled.
4. Enter labour and overhead for the job in rupees, with a reference. Record costs before receiving the output those costs relate to. Each entry debits Work in progress and credits Accrued expenses. Reconcile the accrual against actual payroll and overhead payments to avoid recording the same cost twice. This preview assumes both amounts are accrued. Review the treatment with your accountant.
5. Enter accepted quantity, confirm quality checks and provide output batch or serial details if applicable. A partial receipt allocates the corresponding proportion of remaining WIP. Costs recorded later apply to remaining units. The last receipt clears WIP. Finished stock uses the weighted average unit cost. Unit prices round to paise and small stock valuation differences can occur.
6. For reduced yield, choose Close and reject remaining units and explain the rejection. The final accepted units absorb the remaining balance. If no further output can be recovered, an owner can write off remaining WIP to Production losses with a reason. These actions close the order.
7. Use Job sheet to print or save a PDF. Select a job history row for its posting details. The job estimate uses the current net selling price. Profitability reports actual posted sales less returns and recorded cost of sales by product across all dates. It cannot attribute sales to a specific job. Work orders, material plans, profitability and quick production history can be exported to CSV.

## Phase 11 · Procurement

Back up your data before upgrading. Check older orders against supplier bills. Omega Books recognises earlier conversions when a purchase has the same supplier and the original “From PO-…” note. If that note was changed or removed, review the order manually and reject any already fulfilled order before receiving goods.

1. Under Procurement → Supplier prices, select a product. Compare each supplier’s latest recorded purchase cost after discount and before GST. A saved quotation takes precedence until expiry. Enter quotations excluding GST. Select a row to start an editable order. Check the supplier, tax basis, destination warehouse, quantities and prices before submitting.
2. Reorder uses the selected warehouse’s available stock plus pending, approved and partially received order quantities. At or below the item threshold the suggested quantity brings projected stock to twice the threshold, with a minimum target of one unit. The default threshold is five. Select a row to start a single-item draft with the lowest available price. Add further lines in checkout. No orders are sent automatically.
3. Submit the purchase order for approval. An owner reviews the order under Orders and approves or rejects it. Rejection and closing unreceived quantities require reasons. Cashiers have no procurement access. An order does not change stock or payables.
4. Owners and managers can receive all or part of approved orders. Enter only accepted quantities and applicable batch or serial details. Record the delivery date and reference. Post receipt updates the warehouse and accrues net cost to Goods received not invoiced. Find the printable goods receipt note under Receipts. The tax amounts displayed on the receipt are estimates from the order.
5. Select the receipt, check the supplier invoice, enter its reference and date and record the bill. This version supports one exact-match credit bill per receipt. A supplier invoice spanning multiple receipts or containing price differences requires separate reconciliation. Do not post a direct purchase for goods already received through Procurement. Matching clears the accrual, records input GST and creates a supplier payable without adding stock again. Settle it under Payments. Direct purchases remain available for purchases outside the order workflow.
6. Filter and export the orders, receipts, supplier prices or reorder lists for review. Check goods received but still awaiting bills at period close.

## Phase 10 · Customer rewards

Back up the company before upgrading. Rewards are optional. No earlier invoices earn points retroactively. Owners and managers configure the programme and issue prepaid vouchers. Cashiers can apply rewards on sales.

1. In Rewards → Members, choose an existing party. Set the percentage discount and rupees of net sales needed per point. Save the membership. Select a saved member to revise terms or pause participation. Each invoice earns whole points on its discounted pre-tax value, rounded down, including credit sales. Each redeemed point reduces the selling price by ₹1. Balances follow posting order.
2. In Coupons, choose a unique code, fixed amount or percentage, minimum eligible spend, maximum uses across the company and optional expiry. The minimum applies after manual and membership discounts. Disable a coupon to stop new redemptions. Expiry checks use both today and the invoice date.
3. In Gift vouchers, generate a code and collect the full face value before confirming issue. Treat codes like cash. Select a saved voucher to print or save PDF. The printed amount is the original value. Check the register for the available balance. A cash issue requires the issuing operator to own any open drawer shift. Keep records and backups private.
4. At checkout use F3 to select the member. Open Rewards & vouchers. Discounts apply in order from manual to membership, coupon, then points. Enter at most one coupon and one voucher. A voucher automatically covers up to the remaining invoice total. F8 takes payment for the remainder. Verify the amount before F9 or Ctrl+Enter. Held bills reserve no points, coupons or voucher balances. For restaurant split bills, split before applying codes or redeeming points.
5. For a sales return choose the original customer and Reverse rewards from. Use the original prices and enter the applicable discounts to match the actual refund. The app reverses the original points earned and spent in proportion to returned quantities weighted by original gross line values. If points were already spent the balance may become negative. Unlinked returns leave points unchanged. Coupons and prepaid vouchers are not reinstated. Record the actual refund separately through the return payment fields.
6. Review Rewards → Activity and export CSV for reconciliation. Gift issuance credits the Gift vouchers liability. Redemption debits that liability without reducing the taxable value of the sale. Expired unused balances are retained for review. Loyalty discounts and voucher treatment are implementation assumptions. Confirm tax and accounting treatment for your particular programme before live use.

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

Run Omega-Books-3.0-Setup-x64.exe on a 64-bit Windows 10 or 11 test PC. Choose a dedicated application folder, then a separate writable local folder for company data and automatic backups. Defaults are %LOCALAPPDATA%\Programs\Omega Books and %LOCALAPPDATA%\Omega Books Data. Use Browse to change either drive. The folders must be separate and cannot contain each other. Reinstalling remembers the paths. A new data folder starts empty and does not migrate records. To reopen existing records, select the folder containing books.sqlite. Uninstall preserves this folder. Check the active location in Settings under Security & data. Installation is per Windows user. Close the app before reinstalling. This unsigned preview has been cross-built on Linux. Windows may flag an unknown publisher. Validate on a test PC before using real business records.

Try Orbit Electronics in Demo. Click the company name at the bottom left, choose Create new company, enter a unique name and owner credentials. Keep your password safe. Each company has a separate set of records within one local SQLite file. Anyone with access to the Windows profile may be able to read these files. Use a protected Windows account and encrypted disk. Demo is open to all users.

1. In Settings enter the seller’s details, tax scheme, GSTIN where applicable, state, price basis and invoice defaults. Select the correct tax treatment for each sale. Regular tax uses the entered rates. Composition and Non-GST suppress GST. Interstate uses IGST. Verify classification, rate, place of supply and rounding with your accountant.
2. In Inventory add items, set unit costs, GST rates, HSN/SAC, barcode, opening stock and optional images. Services skip stock tracking. Export CSV for an Excel-compatible template. Imports add new SKUs only. Save UTF-8 CSV, keep headers, enter prices in rupees and format barcodes as text. Blank tax rates import as zero. Back up first.
3. Add customers and suppliers in Parties. Use named parties for credit. Account balances reflect bills and payments. Open a sale or purchase and choose Settle to record an exact or partial payment. Alternatively select a party in Payments and choose Oldest first, a specific invoice, or On account. Excess on an automatic allocation stays on account. On-account receipts reduce the party balance. Apply customer advances to individual invoices under Fulfilment. Reports show current invoice status including later payments.
4. Press F2, scan a barcode or type an SKU and press Enter. Demo SKU 1001 costs ₹2,499 plus 18% GST. F3 selects the party. F4 returns to product search. F5 edits quantity. F10 sets a rupee discount. F6 holds the draft and F7 recalls it.
5. F8 opens payment. Leave tendered blank for full payment or record a partial amount. For split tender select the first method, enter total tendered and specify the second method and its portion. Ctrl+Enter posts once. F9 saves and opens print preview. Check totals before posting. Closing an unheld draft can lose it.
6. In preview select paper and design. Ctrl+P prints. PDF saves locally. Match driver paper, margins and orientation to the preview. Use Ask each time until tested. A preset printer may print immediately. If printing fails, reopen the saved document from Reports. Do not post again.
7. Press Ctrl+K to find documents, products and commands. F1 lists shortcuts and lets you reassign function keys and Ctrl combinations. On-screen hints describe defaults. Use Tab and Shift+Tab for fields, arrow keys for results, Enter to select, Esc to close and Ctrl+B to collapse the sidebar.

## Workflows

- Sales and Purchases include quotes, proformas, delivery records, purchase orders and returns. Stock changes on sales, direct purchases, goods receipts, returns, adjustments and production. A matched bill leaves quantities unchanged. Returns are standalone entries. Check against the original invoice manually.
- Manufacturing uses recipes. Edit the finished item, add components, then post a Production entry with the output quantity and optional wastage. Quick production includes materials and wastage. Work orders also support labour and overhead. Purchases and production update weighted average unit costs. Use Inventory → Adjust stock for corrections. Open an item to review and export the posting history. Stock before recorded movements is inferred. Expiry alerts include expired items and the next 30 days.
- Restaurant opens a table, takeaway or delivery order. Kitchen ticket & hold saves the order and opens a kitchen print preview. Recall the held sale to settle. Reprinting a saved ticket reproduces that ticket.
- Expenses, payments and receipts use the amount field. Use the notes for references. Reports support date ranges and CSV export. Gross profit uses saved unit costs. GST provides document and classification summaries for review only.
- Settings → Manage staff lets the owner add, disable, reactivate, reset passwords and switch roles for staff in a real company. Each user can change their own password. Managers can change operating records. Cashiers can post sales, quotations and kitchen orders and hold drafts. These controls do not isolate local files or hide reports.
- Owner backup exports the current company's records to unencrypted JSON. Store it securely off the computer. Restore replaces the matching company’s records. Users and audit logs remain in SQLite. Test restores first in an isolated Windows profile with the same original company name. Automatic pre-write daily SQLite snapshots keep the latest 14 dates in the selected data folder. These include all companies and staff credentials. Uninstall leaves business data in place.

## Preview limits

Use test data until Windows, printer, backup, security and statutory checks are complete. GST return filing and automated tax rate validation remain external. NIC Direct requires authorized API access and an internet connection. Check legal obligations independently. UPI QR encodes payment instructions only. Verify funds separately. Financial statements are drafts for management review. No statutory certification, payroll or online sync.

New Manufacturer and Restaurant companies start with the matching module enabled. Owners can enable both under Settings. Existing companies retain both by default. Batch and serial control, warehouse transfers and price lists are optional. Equal-share restaurant splits and retrospective supplier advance allocation are unavailable. Templates use structured controls and do not support drag-and-drop positioning. No 50,000-item performance guarantee or statutory certification. Records use transactional JSON snapshots per company in SQLite. Large datasets and many images may slow saving.

## Developer notes

Use Node 24, npm ci, npm run build, npm run check and npm test. Start with Electron 41.5.0 pointing at app/. desktop.cjs runs an isolated Linux Electron test with the runtime in /tmp/e and an X display. test.cjs, gst.test.cjs, excel.test.cjs, banking.test.cjs, fulfilment.test.cjs, jobs.test.cjs, buying.test.cjs, rewards.test.cjs, drawer.test.cjs, tracking.test.cjs, warehouse.test.cjs, accounts.test.cjs and print.test.cjs expect a static server on 127.0.0.1:8844 serving app/ and /usr/bin/chromium. PDF tests require Poppler. Browser mode uses disposable local storage for UI testing only.

For Windows packaging, extract the official Electron 41.5.0 win32-x64 runtime to a clean directory, verify SHA256 80ca17147647872ddf2c5322e7aad198b67ab179954998eebc295316861ecd51, run node brand.mjs RUNTIME_DIRECTORY, then node manifest.mjs RUNTIME_DIRECTORY and makensis -DRUNTIME=RUNTIME_DIRECTORY setup.nsi on Linux with NSIS 3.11. The custom icon source is app/mark.svg. Microsoft Fluent Emoji illustrations and bundled dependency licenses are included in app/.
