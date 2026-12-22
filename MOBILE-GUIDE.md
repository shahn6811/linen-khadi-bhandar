See [Private operations](PRIVATE-OPERATIONS.md) for current account, notification, delivery and payment instructions.

# Linen Khadi Bhandar · Mobile store release

Open [Shop](http://127.0.0.1:4174/shop/) or [Manager](http://127.0.0.1:4174/admin/) on Windows. Use the updated **Desktop → LKB-Mobile** folder. If the server is stopped, double-click **start.cmd**. Only run one copy. Private phone access requires Tailscale Serve, a connected device and **phone.cmd**. See [PHONE.md](PHONE.md). The local demo changes inventory when you place a practice order.

## Customers

* Tap **My account → Create account**. Choose a unique username with 3–36 Latin letters, digits, underscores, dots or dashes. Start with a letter or digit. Use at least 12 characters for your password. Save it privately. Verify your email before you need password recovery.
* Under **Saved addresses**, add up to ten addresses. At checkout choose a saved address and check every field before paying. Guest checkout remains available. My orders includes purchases made while signed in, including Buy Now.
* Enter a coupon in the bag or at checkout. Confirm the reduced total. One code per order applies to merchandise before shipping. If the amount changes, review the code again.
* Follow an unavailable size or cut on its product page. Check **My account → Stock alerts** and use **My account → Notifications → Enable background alerts** if desired. The app shows availability when it refreshes. Stop a watch using the trash icon.
* After delivery, go to **My orders → Write review**, pick one to five stars and send your review. One review per product per account. Editing returns the review to the moderation queue. Public reviews omit the username.

## Owner

| Task | Steps |
|---|---|
| Price, cost and stock | **Bulk inventory**. Search, select up to 100 distinct products and edit individual fields. To apply one selling price across selected products, enter Common price and select Apply to selected. Save once. All changes are rejected together if another sale or edit changes the selected stock. Reopen and verify it. |
| Barcode lookup | In **Bulk inventory**, allow camera access on localhost or private HTTPS. Scan a barcode or QR containing the exact SKU. Alternatively use **Scan photo** or type the SKU. Keep the label in focus. Unmatched codes become searches. |
| Duplicate listing | Select a product, then **Duplicate product**. A new hidden listing starts with copied descriptive fields and price. Provide a new SKU and image, review English and Hindi content, enter quantities and enable visibility. |
| Promotions | **Coupons**. Use a 3–24 character code made of uppercase Latin letters, digits, underscores and dashes. Enter 1–99% off, a minimum subtotal and the last valid day in India. Saving the same code replaces the previous offer. Codes can be reused until removed or expired. |
| Moderate reviews | **Reviews**. Approve or hide each submission. Check for personal details before approval. |
| Track finances | In **Bulk inventory**, record purchase cost per metre or garment before sales. **Reports** uses India dates and snapshots the cost at order time. Set a date range and add expenses such as courier bills, payment fees or rent. Entries use whole rupees. Check the date range again after saving. |
| Estimate profit | Sales include shipping after discounts for paid, packed, shipped and delivered orders. Cancelled, pending and refunded orders are excluded. Demo orders are included in preview. Estimated profit subtracts recorded costs and expenses. Missing historical costs show Incomplete. This is a management estimate. |
| Staff | **Staff** creates and revokes accounts. Stock staff see the inventory and can edit quantities only. Dispatch staff see active fulfilment details and can progress packing, shipping with tracking, and delivery. Only owners manage money, accounts, moderation and settings. In live mode provision the one-time authenticator setup key privately before leaving the creation screen. |
| Staff login | On a separate device or signed-out manager, tap **Staff sign in**. A live account requires its authenticator. Removing the account prevents further staff actions. |
| Order notifications | **Reports → Enable background alerts**. The visible dashboard checks for new paid orders roughly every 20 seconds while no editor is open. Tap Refresh to check immediately. |

**Background alerts** require permission on each browser or installed app. Choose your language before enabling. To change the alert language, disable and re-enable alerts. Keep the Windows server awake and online. Delivery uses the browser provider, may be delayed, and can be blocked by OS settings. On iPhone, open the installed Home Screen app. On a phone use a private HTTPS connection to the running store. No public domain is required. Disabling background alerts stops server delivery for that account on this browser. The open app can still show changes. Check the manager before dispatch.

## Private practice mailbox

1. In **My account**, create a practice customer, then choose **Verify email**. Enter an address such as buyer@example.invalid and your current customer password. Tap **Send code**.
2. On the Windows store PC, press **Win + R** and enter **%LOCALAPPDATA%\LinenKhadiBhandar\preview-mail**. Open the newest matching text file. Type its eight digits in the app and choose **Confirm email**. The file disappears after use. The code expires after ten minutes, five incorrect attempts or a server restart. Wait at least 30 seconds before requesting another.
3. Sign out and choose **Forgot password?** Enter the username and verified email. Request a fresh code, check the same folder and enter a new password of 12–128 characters. Sign in again. Reset ends all customer sessions and clears their push subscriptions. Enable alerts again if desired.
4. To test a stock alert, follow an unavailable size, enable alerts and close the shop tab. Restore stock in the dashboard. To test owner alerts, enable them in Reports, close the dashboard tab and place a practice order. Keep the server running.

The mailbox is a simulation. Anyone with access to that Windows folder can read pending codes. Use fictional details and keep it private. It cannot establish real email ownership. Owner and staff access are managed separately. Before live use, configure a verified sender and test delivery with approved recipients in staging. Never promote demo accounts into the live database.

Use the Hindi fields in the product editor for new merchandise. The app leaves custom content, third-party screens and customer reviews in the language entered.

## Test and release

Use a disposable database for practice. The release suite runs against isolated stores. Use Node.js 24, npm.cmd ci, npm.cmd run build, npm.cmd test, then npm.cmd run test:ui with the Playwright setup in README.md. The scanner library is bundled locally and loaded only for scanning. The installed build starts without npm.

The ZIP omits database content, customer data, uploads and credentials. Keep verified backups outside the project. A clean launch candidate excludes preview accounts, expenses, coupons, cost records, alerts and reviews. Re-enter live costs, permissions and offers in the approved store. See [LAUNCH.md](LAUNCH.md) and [RUNBOOK.md](RUNBOOK.md) before staging. Do not collect customer details or accept payments in the demo.

