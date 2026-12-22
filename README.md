See [Private operations](PRIVATE-OPERATIONS.md) for new Windows practice features, tests and remaining launch work.

# Linen Khadi Bhandar

**Start with the [launch handoff](LAUNCH.md) before configuring payments or hosting.**

[Open the local shop](http://127.0.0.1:4174/) · [Shop manager](http://127.0.0.1:4174/admin) · [Phone setup](PHONE.md) · [Hosting and launch](RUNBOOK.md)

**[Accounts, inventory, staff, discounts and reports](MOBILE-GUIDE.md)**

## Start on Windows

1. Install Node.js 24 if needed. Double-click **start.cmd** once. Keep the window open. If the shop is already running, open the links above. Use Ctrl+C in the server window to stop it.
2. Open **Shop manager** on the PC. Use the existing password for an upgraded store. A new database asks you to create an owner password. An unexpected setup screen usually means you are using the wrong Windows account or database. Check the data path before continuing.
3. The private preview simulates payment and changes stock. Use fictional details for checkout tests. Use **phone.cmd** for private Tailscale access.
4. Run **npm.cmd run backup** from this folder before changing a large collection or moving computers.

The included React build runs with Node alone. On another PC, the application starts with an empty collection. The code ZIP intentionally contains no catalogue, database, passwords, customer records or photos. To restore an existing store, use a separate verified backup.

## Manage the shop

| Task | Where to go |
| --- | --- |
| Shop name, announcement, address, support, story and policies | Open the gear in the dashboard header and click **Save store settings**. |
| Owner sign-in | In **Settings → Account security** review the 20 most recent events and change the owner password. Saving a new password signs out other devices. Live mode also requires an authenticator. |
| Feature products at the top | Open **Home slider** under the sales summary. Search by name or SKU, tap **+** to pin up to six items, reorder with the arrows and tap **Save slider**. To reset, choose **Use auto order** and save. |
| Change collection banners | Open either banner under **Settings → Home page**. Use a wide image with the subject towards the right. Set headline, italic phrase, caption, description, button and target. Remove a photo to use a plain background. |
| Add merchandise | **Products → Add product**. Use one unique SKU per colour or roll. Choose fabric or ready-made carefully. SKU and category are fixed after creation. Upload a cover and up to three detail photos. Add descriptions, measurements and care. |
| Update price and placement | Select a product. Set whole rupees per piece or metre, packed grams per metre or piece, product type and display order. Lower numbers appear first. Uncheck **Show in storefront** to withdraw an item without removing its order history. |
| Set variants | Provide a comma-separated list of sizes or cut lengths, up to 20. Use half-metre steps for fabric. All cuts draw from one roll. Garment sizes have separate counts. Stock for removed sizes stays in the editor for reconciliation. |
| Change inventory | Choose **Stock** and open a row. Use the stepper or enter the total. A concurrent order or edit can require a refresh. Reopen the item to get its latest values. |
| Manage fulfilment | **Orders → select an order**. Check payment, pack, enter courier and tracking, mark shipped, then delivered. Demo cancellation or refund restores stock. Check actual returns before restocking paid live orders. |
| Delivery and closing temporarily | Settings controls the flat fee, serviceable PINs and checkout pause. Delivery settings are separate for demo, test and live. Only demo allows a blank PIN list. |
| Review samples | Filter **Products → Samples** in preview to show or hide all. Add new SKUs for the real range. The preview flag is permanent. |

The slider fills free places by display order, starting with the lowest number. It skips hidden items, items without a cover and items with no available size or cut length. A pinned item returns automatically when available again. The slider shows one item without playback controls. When no products qualify, the collection banners appear at the top instead of below the catalogue.

The slider advances every 5.2 seconds. Swipe, use the arrows or choose a thumbnail. Tap pause to hold a slide. Reduced motion starts the slider paused. Open a product to select a size or cut length, or use the heart to save it.

The shop refreshes when it regains focus and every 15 seconds while visible. The dashboard list refreshes every 20 seconds when no editor is open. Product stock, visibility, price, delivery terms and checkout pause are checked again by Node when submitting. Saved items and the cart stay in the customer's browser. Order status is available by order ID.

## Data and recovery

The default Windows file is **%LOCALAPPDATA%\LinenKhadiBhandar\shop.sqlite**. Paste **%LOCALAPPDATA%\LinenKhadiBhandar** into Explorer. Product and banner photos live in this external SQLite database and are served under /photos/. A new image gets a new URL. The code directory can be upgraded independently. Run one shop service per database.

- Backups go into a **backups** folder beside the database. Treat both as private. Keep a separate encrypted copy off the PC. The backup command verifies database integrity, stock, media references and order totals. Use **npm.cmd run verify:backup -- "C:\path\to\backup.sqlite"** for an offline restore rehearsal.
- Restore to a new path with the shop stopped. In a fresh PowerShell window, set $env:SHOP_DB to the full path of the restored copy before starting the shop. Verify the owner login, product photos, latest orders and stock. Preserve the previous file for rollback. For a gateway database use the offline restore checker. Keep a duplicate production database disconnected from live services.
- For an older v1 shop only, stop v1 and run **npm.cmd run migrate -- "C:\path\to\old-shop"**. The old folder must include shop.sqlite, src.jsx and public. The import refuses to replace an existing destination. The upgraded Desktop copy has already been migrated on the original PC.
- For a clean candidate, run the commands below. Only non-sample products, their stock, uploaded product media and store content are copied. Imported preview banners, orders, mail queue, accounts and delivery overrides stay out. The new file starts paused. Create a fresh owner on localhost, check counts against physical stock, then follow the [launch runbook](RUNBOOK.md). Keep separate test and live files.

```powershell
npm.cmd run prepare:store -- "$env:LOCALAPPDATA\LinenKhadiBhandar\candidate.sqlite"
$env:SHOP_DB = "$env:LOCALAPPDATA\LinenKhadiBhandar\candidate.sqlite"
$env:PORT = "4180"
node server.mjs
```

## Developer setup

| Path | Responsibility |
| --- | --- |
| frontend/src/shop | React storefront, live catalogue, browsing, bag and checkout |
| frontend/src/admin | React dashboard, inventory editor, order workflow and store settings |
| frontend/src/shared | Accessible dialogs, brand and money formatting |
| frontend/public and frontend/dist | Source styles, fonts, SVG mark and HTML, then compiled browser assets |
| backend/src | Node HTTP API, validation, storage, routes, business services and provider integrations |
| backend/scripts and backend/test | Legacy import, candidate preparation, verified backup and automated tests |
| deploy | Single-host nginx and systemd examples |

From the project root, run **npm.cmd ci**, **npm.cmd run build** and **npm.cmd test**. Windows includes prebuilt browser files in the release ZIP. On Linux use npm in place of npm.cmd.

- For independent development, run **npm.cmd run dev:api** and **npm.cmd run dev:web** in two terminals. Open [React on 5173](http://127.0.0.1:5173) or [admin on 5173](http://127.0.0.1:5173/admin). The development proxy forwards API and photo requests to port 4175. The API defaults to dev.sqlite, separate from the preview. Changes rebuild automatically. Refresh the browser to load them.
- For a single origin, **npm.cmd start** runs the API with frontend/dist on port 4174. Set FRONTEND_DIST for a custom compiled asset directory or API_ONLY=1 for an API-only deployment.
- For repeatable UI verification, install the optional browser test runner with **npm.cmd install --no-save --package-lock=false playwright@1.62.1** and use **npm.cmd run test:ui** after building. Windows uses Microsoft Edge. For Linux install Playwright Chromium first. The four UI workflows run with an in-memory practice store and an isolated temporary payment store. They generate a colour swatch at runtime and intercept the test redirect. Backend tests simulate third-party services.

## End-to-end acceptance

1. Open the shop and admin side by side using a separate test database. Publish a banner, announcement, fee and allowed PIN. Return to the shop and confirm they appear without rebuilding.
2. Add a garment with XS and XXL and a fabric with 6 m on the roll. Upload a cover and detail. Try filters, search, saved items, gallery zoom, product links and cart controls on desktop and phone.
3. Add two 2.5 m cuts. Test a declined payment, unavailable PIN and a price change in another tab. Check that failed orders take no stock and changed totals require review.
4. Place a successful test order. Confirm the fee, order ID, matching admin order and 1 m remaining. Pack it, add tracking and check **Track order** in the shop. Refund the demo order once. Confirm 6 m is available again.
5. Hide the item and pause checkout. Confirm it disappears from the shop and checkout is unavailable. Restart the preview and confirm saved settings and photos persist. Back up and test a restore separately.

Real payments, customer emails, shipping, DNS, hosting, business policies and provider verification require the remaining work in [RUNBOOK.md](RUNBOOK.md).

## Mobile release

Use /shop/ and /admin/ for the separate apps on HTTPS. Install each from the browser menu or Safari Share → Add to Home Screen. The PC and private connection must stay running. Offline launch offers reconnection guidance only.

Switch between हिन्दी and English in the top bar. In the product editor use Hindi product details. Settings accepts an optional Hindi story, policies and a WhatsApp number starting with 91. Until configured, the WhatsApp button shares a product link. Private links work only on connected devices.

Buy now checks out the selected item separately. The product PIN field checks configured delivery coverage. Final confirmation happens during checkout.


See [the mobile guide](MOBILE-GUIDE.md) for the private practice mailbox, customer verification, reset and background alerts. Run npm.cmd ci and npm.cmd run build at the repository root to regenerate the Web Push bundle and React apps. The bundled server generates its own VAPID keys in the private database. Set VAPID_SUBJECT to a monitored mailto URI before live use. Keep backups private.
