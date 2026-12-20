# Omega Books 3.0 · Windows LAN setup

One PC hosts one company while the owner is signed in. Staff work from separate Omega Books installations on the same trusted private network. Billing needs no internet connection. NIC services still need internet access.

## Prepare the host

1. Close Omega Books and back up the host data folder. Pilot with a test company and two Windows PCs before using live records. Install 3.0 on every PC. Keep every data folder on a local disk. Never point two installations at the same SQLite file or use a network share for the live database.
2. Open the real company as Owner. In Settings → Manage staff, give each staff member a separate Cashier or Manager account and a strong, unique password. Demo companies cannot be shared.
3. In Settings → LAN access, select the private IPv4 address of the Ethernet or Wi-Fi adapter connected to the staff PCs. Choose Start LAN sharing. Keep the host awake and signed in. Lock the Windows screen when unattended.
4. If Windows Firewall prompts, allow Omega Books only on the private network. If required, ask your administrator to allow inbound TCP 43821 for Omega Books on the host, restricted to the trusted local subnet. Do not forward this port through a router or expose it to the internet.
5. Copy the entire private LAN code and pass it directly to authorized staff through a trusted channel. It contains the host address, a certificate fingerprint and a random session secret. A new code is issued each time sharing starts.

## Connect each workstation

1. Open the company switcher at the bottom of the sidebar, including when the app starts in Demo. Select Join LAN.
2. Paste the code and enter the staff username and password. Choose Connect. Check the LAN staff indicator and company name before billing.
3. Print or save PDFs locally. Backups, restore, user management, NIC generation and owner accounting remain on the host. Use the host for password changes. Like local staff sessions, remote sessions receive company records including financial details. Only enroll trusted staff and devices. Role controls restrict operations and do not provide field-level confidentiality.

## Concurrent billing and recovery

- The host checks each write against the current company revision. Other workstations poll approximately every three seconds. Open dialogs can delay updates. Up to 32 consecutive sales can sync as invoice and stock changes. Other changes or larger gaps trigger a full refresh.
- If another user saved first, close the dialog, let records refresh, review quantities, pricing and payments, then retry. For a stale form, reopen it. Never assume a disconnected sale failed. Reconnect and check invoice history and stock before charging or submitting again.
- Choose Stop sharing to disconnect everyone. Signing out, switching companies or closing the host ends sharing. Disable an account or change its role or password to revoke its session on the next request. Staff can switch companies to leave LAN mode.
- If connection fails, check the latest code, host power, chosen adapter, firewall, guest Wi-Fi isolation and compatible versions. After five failed attempts from one address, wait one minute. Disconnected clients cannot queue transactions offline.
- The host accepts up to 32 simultaneous connections. This is a connection limit, not a tested capacity. Full snapshot transfers are memory-bound. Test representative company sizes and simultaneous counters. The service uses TLS 1.3 with session-specific certificate pinning. No Windows service runs after the host application exits.

## Pilot checklist

Sign in on two workstations with different accounts. Sell the same test product concurrently. Check invoice numbers, stock and actor names in the host audit log. Verify each printer, disable one account and stop sharing. Confirm the host can reopen the records after restart.

The automated Linux integration test uses separate Electron processes and a second TLS client. Run npm run build followed by DISPLAY=:89 node --test lan.test.cjs with the project's Linux Electron test runtime, a private adapter and a free TCP port 43821. Use an isolated test network.
