# Linen Khadi Bhandar launch and operations

## Current state

The local shop runs at http://127.0.0.1:4174 and the owner dashboard at http://127.0.0.1:4174/admin. Double-click start.cmd if stopped. This starts demo mode unless environment variables override it. Set the first owner password privately on this PC. Demo orders change inventory. Use fictional details only.

The archive includes bundled React, Node source, tests and deployment examples. No database, owner password, backup or provider secrets are included. Node 24 is required. In a fresh copy run npm ci, npm test and npm run build to reproduce the app. The bundled server runs with node server.mjs without npm installation. Use npm.cmd on Windows.

## Moving from the preview to staging

Start from a new empty file or use the prepare:store command in README.md. Verify each non-sample product and count physical stock. Demo orders can change the stock copied into a candidate. A candidate has checkout paused and needs its own owner. Its initial live fee and PIN list come from the live environment. Sign into Settings after switching modes to confirm them and resume checkout for the private launch test.

The main app serves frontend/dist and the Node API from one origin. If you host the React files separately, set API_ONLY=1 on the Node service and serve the frontend/dist directory from the same HTTPS origin through nginx. Map / to index.html and /admin to admin.html. Reverse proxy /api/, /photos/, /webhooks/ and /health to the loopback API, with the original host. Retain the same administrator restrictions, including admin.html and admin assets. Publish only the compiled client assets.

## Owner access and private files

Use [LAUNCH.md](LAUNCH.md) for the inputs, permissions and sequence. The desktop preview keeps its current password. When a pre-upgrade owner first signs in successfully, the app updates the stored password hash. The dashboard shows the most recent 20 security and shop events, retaining up to 2,000 locally. The event list omits contact details and credentials.

For live mode, configure an authenticator in a private terminal on the target machine. Run the following command as the service identity with a new unused filename in its private directory. Avoid a recorded shell. Enroll before loading the production environment. The QR code is private and the six-digit confirmation is entered only in this local program.

```sh
node backend/scripts/enroll.mjs /var/lib/lkb/owner.key
```

Scan with your authenticator and confirm the current code. Set ADMIN_TOTP_FILE=/var/lib/lkb/owner.key in the host configuration. Keep this key readable only by the service account. Keep the clock synchronized. Store the password in your password manager and an encrypted recovery copy of the authenticator material separately. Confirm login on a trusted second device before relying on it. For a lost authenticator use the approved recovery copy. If replacement is necessary, have the verified host administrator repeat enrollment using a new filename on the private host, update the protected configuration and restart. Review activity, change the password and retire the old key. There is no public reset route.

The session lifetime is four hours in live mode and eight hours in preview or test. The service accepts up to five signed-in devices. Password changes end other sessions. Protect administration with both the trusted network and the owner login.

## Collect before launch

| Area | Decisions and non-secret details | Private server configuration |
| --- | --- | --- |
| Razorpay | Account activation status, test mode access, approved website, settlement setup and readiness for a small payment/refund | RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET matching the environment |
| Shiprocket | API access, pickup location nickname, verified full pickup and return address, Dildar Nagar PIN confirmation, courier wallet, actual package sizes and weights | SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD for a dedicated API user, SHIPROCKET_PICKUP and PICKUP_PIN |
| Delivery | Approved six-digit destinations, prepaid only, one fixed fee in whole rupees including zero for free shipping | DELIVERY_PINS and SHIPPING_INR are required as initial defaults. Saved values in Settings override them for the current mode. |
| Domain | Desired hostname, current DNS provider, existing website and mail records to preserve, preferred staging hostname | PUBLIC_ORIGIN as exact HTTPS origin with no trailing slash |
| Hosting | Provider, region, budget, existing VPS or new server, protected admin IP or VPN, backup destination and alert contact | Single persistent SHOP_DB path, restricted configuration file and deployment access |
| Email | Resend account, verified sender domain, From address and test inbox | RESEND_API_KEY, MAIL_FROM and TEST_EMAIL |
| Shop | Real products, prices, units, stock, colours, photos and weights. Approve tax treatment, receipt/invoice process, contact, shipping, privacy, cancellation, return and refund terms | Set contact and policies in Settings. STORE_CONTACT and STORE_POLICIES supply initial defaults. |

Never paste API secrets, passwords, OTPs, bank details, identity documents or private SSH keys into chat. Use the provider console for verification. Put secrets only in the private server environment or a restricted file outside shared folders. Use a limited invite or supervised sign-in for DNS and hosting. Do not overwrite existing mail or website records.

## Staging

1. Create separate demo, test and live SQLite files. For each new database, set SHOP_DB to its absolute path and first start without network exposure in demo mode. Set the owner password at /admin using localhost or an SSH tunnel. Stop the process before changing mode. Keep a secure backup of the password. Do not place sample orders in the future live database.
2. Keep a private copy of launch.env.example named launch.env for testing. Set SHOP_DB to the test database only. Fill in test keys, webhook secret, PINs, fee and test email settings. Run npm run gateway. Local testing without PUBLIC_ORIGIN uses polling. For full callbacks set a separate staging HTTPS origin and restrict storefront access while allowing the webhook endpoint. Use a separate webhook secret in each environment.
3. Configure Razorpay at https://YOUR-HOST/webhooks/razorpay for payment_link.paid, payment_link.expired and payment_link.cancelled. Verify delivery from the dashboard. Signed events trigger a server-side fetch. The browser callback never establishes payment. Links last 30 minutes. Polling runs every 30 seconds. Failed card attempts can leave a link payable until expiry. A confirmed cancellation or expiry releases the reservation.
4. Test success, failure, retry, timeout, cancellation, refund, restart and delivery updates. Verify provider IDs, exact amount, stock, status and inbox independently. Test messages go to TEST_EMAIL. Shiprocket creation is disabled in test mode. Do not submit live parcels for simulated payments.
5. On the live database exclude all samples, upload real products and review settings. Verify roll lengths in half-metre increments, size quantities, stock reserved for counter sales, fees and packed weights. Use one SKU per roll or garment colour. Set the allowed cuts and sizes in each product. Replace or remove every imported preview banner.
6. Before public sales, approve all business terms, verify the support and invoicing workflow and review deployment access. Configure SHOP_MODE=live, NODE_ENV=production, LAUNCH_APPROVED=yes, the live credentials and HTTPS origin only after approval. Keep the shop access-restricted for a real low-value order, refund and real shipment to an approved address. Verify payment settlement, courier pickup, customer email, tracking and delivery. Open only after sign-off.

## Hosting example

The deploy folder targets a single Linux VPS with systemd, nginx, Node 24 at /usr/bin/node and a persistent local disk. These templates have not been executed on your host. Avoid multiple writers, ephemeral storage and serverless deployment for this version.

- Create a non-login lkb service account and a private /var/lib/lkb directory owned by lkb. Put the prepared database at /var/lib/lkb/shop.sqlite. Protect it with owner-only permissions. Keep the app at /opt/lkb read-only to the service. Use root-owned /etc/lkb/shop.env with mode 0600. The service sets SHOP_DB. Remove any empty SHOP_DB override from the environment file. The supplied service runs a read-only configuration check before starting the live app. For staging, use a separate service and omit the live-only ExecStartPre line. Use a different origin, database, port, configuration file and matching reverse proxy. The first successful gateway configuration pins that database to the selected mode. Do not start a restored live database with the live service still running elsewhere. Use a systemd-compatible environment file, with quoted text values and no shell commands.
- Point only the agreed hostname at the server. Preserve all other records. Set up HTTPS and automatic certificate renewal. Replace shop.example.com in deploy/nginx.conf.example. Copy deploy/lkb-admin.conf.example and deploy/lkb-pilot.conf.example to /etc/nginx/lkb-admin.conf and /etc/nginx/lkb-pilot.conf. Add the actual trusted admin network to both files and pilot testers to the pilot file only. Include the monitor address in the pilot rules if needed. Only the payment webhook is initially accessible outside those networks. Test with nginx -t before reloading. At public launch replace the pilot file rules with one allow-all rule as shown in its comments. Keep the admin file restricted. Use a direct DNS record for this template. A CDN needs separate trusted client IP handling. Limit inbound access to HTTPS, certificate validation and restricted management. Keep 4174 on loopback.
- Place the service and timer files in /etc/systemd/system. Reload systemd, enable lkb.service and lkb-backup.timer and test lkb-backup.service. Test nginx configuration before reloading. Keep the previous app and a verified backup for rollback. Check that the public cannot reach /admin or /api/admin. Use a trusted admin network for both.
- Monitor /health externally, server restarts, disk space, provider failures, overdue payments, backup timestamps and the service journal. A 503 can indicate stalled payments, refund issues or exhausted email retries. HTTP 200 does not verify provider access.
- The backup timer runs at 02:30 server time. Run **npm run verify:backup -- /absolute/path/to/snapshot.sqlite** periodically to rehearse offline restoration. Set a retention policy and encrypted off-host copies with the chosen provider. Test a restore to a separate database before launch and after major changes. Never overwrite newer orders with an old snapshot without reconciling the provider ledgers.

## Order desk

- Dispatch only after verifying payment. If a link or network result is unclear, check the original order in Razorpay before creating a replacement. The app blocks a second pending order for the same phone. If the initial payment response is uncertain, keep the order pending while the app checks the original reference. If it finds a link the original buyer can continue from order status. When repeated checks are unavailable the order stays reserved. After 40 minutes a successful empty lookup can release it. A 503 health status can also indicate an uncertain shipment. Reconcile the saved order reference in Shiprocket before booking anything manually. Resolve stuck payments before retrying.
- Mark paid orders packed. Enter actual outside dimensions in cm and packed weight in kg. Create Shiprocket order checks availability then submits a prepaid order. This is a real action in live mode. If uncertain, look up the displayed order reference in Shiprocket before creating anything manually. Select courier, obtain AWB, print label and book pickup there. Enter courier and tracking in the shop and mark shipped. Confirm delivery manually. The live app checks the PIN and estimates courier availability with the saved packed weight per piece or metre before requesting payment. Set the weight for each SKU. The charge is a fixed store fee. The second courier check uses the actual packed box dimensions and weight.
- Full refund requests use Razorpay. Handle partial refunds outside the dashboard and reconcile them manually. Cancel shipments separately. Review provider status before retrying a refund. If a refund was issued outside this app, reconcile it manually. Inspect returns before manually restoring stock. Demo refunds restore stock automatically.
- Email updates for paid, shipped, delivered and refunded states are queued. Check delivery in Resend. Retry missed messages from the dashboard after correcting settings. The shop uses email for automatic updates. Status links are private to the recipient.
- Use npm run backup with the intended SHOP_DB. A verified snapshot includes account data, orders and product photos. Store it privately. Monitor backups and verify recovery periodically.
