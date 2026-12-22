# Windows practice store · Phases 3–5

Run **start.cmd** once from the Desktop LKB-Mobile folder. Leave the server running. Open [Shop](http://127.0.0.1:4174/shop/) and [Manager](http://127.0.0.1:4174/admin/). These links are local to the PC. No public hosting, DNS or Tailscale changes are needed. The demo stores any records you create. Use fictional customer and seller information.

## Accounts and notifications

Sign in before saving items to keep a personal wishlist across devices. Guest saves last for this browser tab and are cleared on login. Earlier shared saves cannot be safely assigned to a specific customer. Save those products again while signed in. Bags, comparisons and recent products are local to the account and browser.

Customer updates appear in **My account → Notifications**. Owner updates appear under **Notifications** in the signed-in dashboard. Choose **Enable background alerts** on each device, then **Test device notification**. This tests the browser display. A real background push also requires a network connection, a valid subscription and the running store. The customer receives order changes, request changes and watched restocks. The owner receives new orders and stock threshold alerts. Sign-out removes the subscription for that account and browser.

A blank delivery PIN list in **Store settings** checks only that the six digits start with 1–9. A configured list limits checkout to those areas. Actual courier availability is checked in gateway checkout using Shiprocket.

## First setup

1. Open **Store rules**. The low-stock threshold defaults to three per variant, including metres for fabric. Set an estimated number of days to show a calendar date for served PIN codes. Zero hides it. This is a store estimate.
2. COD is disabled by default. For a practice order set the maximum to ₹2,000. Optionally enter comma-separated PIN codes. The delivery area in Store settings still applies. To disable COD, reset the limit to zero.
3. Seller, GSTIN and tax fields are optional sample values. The displayed GST portion assumes a single inclusive rate on discounted merchandise excluding delivery. Check the rate and invoice design with your accountant before real use. PDF output is a practice receipt.
4. **Import CSV → Download template** provides two examples. Excel can save a UTF-8 CSV. Keep the header, avoid commas and quotes inside fields and replace the example rows. Use unique uppercase SKUs, whole rupee prices and weight in grams. Separate garment sizes and corresponding counts with the vertical bar. Fabric has a list of cuts and one roll quantity in metres. Import at most 100 new SKUs per file. Review the preview and import. One invalid row rejects the batch. Open Hidden, edit each draft, add photos and publish.
5. Enter measurements in the garment editor as **S: 94 cm, M: 100 cm, L: 106 cm** using the actual garment chest circumferences. The guide converts between inches and centimetres and chooses the smallest listed circumference that fits the entered garment measurement. Missing data prompts a check with the shop.

## Test shopping and returns

- Sign in before ordering to link the order to the account. Open product details to compare up to three items, browse similar products or see the size guide. The saved bag reminder appears on a later visit to the same browser after one hour.
- Choose an eligible PIN and then COD. Gift wrap is hidden. Confirm the order appears in **To pack**. No money moves. For COD, mark delivered only after simulated cash collection. COD enters paid sales on delivery.
- From **My account → My orders** request cancellation before shipment. After delivery request a full return or a different size for all pieces of one garment line. Guests can track with an order ID. Self-service requests require a linked account.
- In **Requests**, check the order ID and reason. Reply, approve or decline. After approval confirm cancellation or inspect the returned goods, then complete. Completing restores inventory or swaps the selected size if available. A pending case blocks ordinary order changes. The test refund updates local records only.
- Choose **Print / save PDF** from the order. In Windows select Microsoft Print to PDF or Save as PDF.
- Reviews require a delivered purchase. Upload an optional image with permission to publish it. The owner moderates the review and photo together. Resubmitting replaces the prior review and removes a prior photo if no new image is supplied.
- Trial rewards earn one point per whole ₹100 of delivered merchandise after discounts. A new customer can enter an existing username at registration. That referrer gets 25 points after the first qualifying delivery. Use points instead of a coupon at ₹1 per point with at least ₹1 left. Refunded sales cease to earn points. These are demo rules.

## Run the business

- **Customers** lists registered accounts, purchase history, segments and internal notes. Guest purchases remain in Orders.
- **Purchases** records received goods by supplier, SKU and variant. It adds stock and sets the cost for future sales. The purchase list shows the latest 200 entries. **Stock history** shows the latest 300 quantity changes from this update onwards.
- **Coupons** accepts optional start dates and inclusive end dates in Indian time. **Reports** includes top products and average order value. Expand **Today in India** for today's totals by order date.
- **Notifications → Enable background alerts** opts this browser into new orders and low stock when a variant crosses the threshold. Check **System health** for the push queue and last automatic backup.
- See [the mobile guide](MOBILE-GUIDE.md) for customer email codes, sign-in and device permissions. To recover a forgotten private owner password, stop the shop first. Open PowerShell in the installed folder and run **.\\Recover-Owner.ps1**. This local Windows operator tool takes a backup and prompts twice for a new password. Protect the Windows account. Restart the shop afterwards.

## Backup, verification and rollback

The running server checks hourly and takes a verified snapshot when the last automatic copy is at least 24 hours old. Seven automatic daily copies are retained beside the database in **%LOCALAPPDATA%\\LinenKhadiBhandar\\backups**. Manual snapshots remain separate. A local backup does not cover loss of the PC. Keep encrypted copies on separate storage. Check [health](http://127.0.0.1:4174/health) for failure signals.

For testing from a separate source folder with Node 24 and Edge, use the development dependencies in README. Run **npm.cmd test**, **npm.cmd run test:ui** and **npm.cmd run test:restore** from the project root. The restore rehearsal uses a fresh temporary database, simultaneous checkouts, a restored copy and a test owner. It never resets the installed account.

For rollback, stop the application, preserve the current store and select the matching prior ZIP and verified snapshot. Extract into a separate folder. Copy the snapshot to a fresh absolute path outside both project folders, set SHOP_DB to that copy for the session, and run node server.mjs. Check inventory, orders and login before adopting the copy. Keep any later transactions for reconciliation.

## Remaining launch work

Private-only workflows include COD, rewards, gift options and self-service cases. Connect real payment reconciliation, refunds, returns, COD collection, courier updates and approved business rules before enabling them in live mode. Confirm invoice numbering, taxes, eligibility windows and legal terms. Configure provider email, SMS or social authentication and WhatsApp separately. Test mobile delivery on real phones. Review permission boundaries, accessibility with assistive technology and performance against expected traffic. A public deployment still needs hosting, credentials, external monitoring, off-site backups, a release and rollback pipeline and an independent assessment. Demo robots rules disallow indexing. Live-only sitemap and product metadata need verification on the final domain.


## Reviews, coupons and real checkout

Use a signed-in practice customer to place a test order. In the owner dashboard mark it packed, shipped with a test reference, then delivered. The same customer opens My account, My orders and Write review. Select a star rating and enter text. In Reviews the owner approves it before it appears on the product. A guest order cannot be linked to an account afterwards.

Create a code in Coupons. For example, enter WEAVE10, 10 percent, minimum ₹500 and a future expiry. In the bag enter weave10 and press Apply. A ₹600 merchandise subtotal becomes ₹540 before delivery. The server checks eligibility and recalculates the amount at checkout. A code is never active just because it appears in this guide.

Demo orders save locally and reduce stock. Use separate test and live databases. The gateway path is covered in [the launch runbook](RUNBOOK.md). Start with Razorpay test keys and a separate webhook secret, a private HTTPS pilot, Shiprocket API credentials, verified pickup location, permitted PINs and email configuration. Confirm payment, refunds, inventory and courier reconciliation in staging. Only an approved live release with real catalogue, policies, activation, live credentials and verified callbacks should take money. Never place keys in React, in chat or in the ZIP.

## Shopping in the private preview

Choose a category on Home or browse New arrivals. Quick add asks for a garment size or fabric length. For fabric listings, a model photo illustrates a possible finished outfit. The price is per metre.

In My account, open Account security for email verification or Notifications for alerts. Checkout starts with delivery details. The preview checks PIN format only. On the payment step, expand Testing options to choose a simulated outcome. Use fictional details. No money moves or shipment is booked.

## Managing from a phone

Open /admin/ on your private store and sign in as owner. Use Home to return to the overview. Tap Orders today to see orders placed since midnight in India. In private preview the sales total can include simulated payments. Cash on delivery contributes only after delivery.

- Tap New orders to see orders waiting for packing, or To ship for packed orders.
- Tap Low stock, then a product to adjust quantities. Products opens the full editor for photos and prices.
- Use Add product in the bottom bar to create a listing. Check the garment or fabric selection before saving.
- Use Clear beside search to remove the search text and filter for the current list.
- Find reviews, requests, coupons, reports and inventory tools under Store tools on Home. On wide screens these appear in the left sidebar.
