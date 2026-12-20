<img src="app/mark.svg" width="80" alt="Omega Books app icon">

# Omega Books

Offline billing, inventory and accounting for Windows. Run a single checkout or connect several counters to one company over a private LAN. The host stores the company records locally in SQLite.

**[Download the Windows x64 installer](https://github.com/pastemedia/Omega-Books/releases/download/v3.0.1/Omega-Books-3.0.1-Setup-x64.exe)** · [Release notes and checksum](https://github.com/pastemedia/Omega-Books/releases/tag/v3.0.1) · [Feature guide](GUIDE.md)

> **3.0.1 preview** · The installer is unsigned. Pilot with a test company on Windows 10 or 11 before using live records. Verify printing, backups and LAN access on your own hardware.

## What you can do

| Business | Typical workflow |
| --- | --- |
| Retail | Scan items, accept payments, track stock and print 58 mm or 80 mm receipts. |
| Manufacturing | Create recipes, issue materials, record production and track finished goods. |
| Services | Prepare quotations, issue A4 or A5 invoices and track outstanding payments. |
| Restaurants | Manage tables, send kitchen tickets, hold orders and split bills. |

Owners can manage staff, review audit logs and schedule backups. GST tools include GSTR-1 JSON export. Review the export before filing through the GST portal. Direct NIC e-invoice and e-way bill generation requires authorized API access and an internet connection.

## Install and start billing

1. If upgrading, close Omega Books and copy the entire data folder to protected storage. Read the [database upgrade guide](DATABASE.md) before opening an older database.
2. Run the installer. Choose an application folder and a separate writable local data folder. To reopen existing records, choose the folder containing `books.sqlite`.
3. Explore the demo company. Use the company switcher at the bottom of the sidebar to create your business and set the owner password.
4. Add an item in Inventory. Press **F2** to start a sale, **F4** to find an item or **F1** to view keyboard shortcuts.
5. Under Settings, configure printers and backups. Open **About Omega Books** with **Ctrl+I** to check your version and connection mode.

## Share a company over LAN

Install the same version on each PC. On the host, create staff accounts and choose **Settings → LAN access → Start LAN sharing**. On each workstation, open the company switcher, select **Join LAN** and enter the private code and staff credentials.

Keep the host running and signed in. Only the host should open the shared company database. Never place the live SQLite file on a network share. See [LAN setup and recovery](LAN.md) for firewall settings and interrupted sales.

## Verify the download

Download `SHA256.txt` from the release. In PowerShell, run the following command in your download folder and compare the hash with the installer entry.

```powershell
Get-FileHash .\Omega-Books-3.0.1-Setup-x64.exe -Algorithm SHA256
```

## Build from source

Use Node.js 24 and npm from the repository root.

```sh
npm ci
npm run build
npm run check
npm test
```

Run the built `app/` directory with Electron 41.5.0. See [developer notes](GUIDE.md#developer-notes) for desktop tests and Windows packaging. The [database benchmark](DATABASE.md#measurement-and-limits) describes the synthetic workload and performance limits.
