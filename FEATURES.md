# Private store feature guide

Windows stays in demo mode. None of these setup steps authorizes sending messages, booking shipments, publishing a feed or taking payments. Keep credentials in the host's private environment. Use fresh staging and live databases.

## 1. Returns and exchanges

Sign in before purchase. Open My account → My orders. Request cancellation before dispatch, or a full return or garment size exchange after delivery. The owner reviews Requests. A request blocks ordinary dispatch until resolved. Confirm policy eligibility manually. Approve a delivered return or exchange to start a reverse pickup when enabled. Inspect the goods before adjusting stock. For prepaid orders issue the full refund through Orders and wait for confirmation before completing the request. For a delivered COD return confirm inspection and authorize the refund in Requests. For a live exchange enter the replacement tracking details in the reply. This workflow handles full returns and individual garment size exchanges. See AUTOMATION.md for exceptions and setup.

## 2. COD

Use Store rules to set the amount limit and optional PIN subset. A zero limit disables COD. Preview retains its simulation. On the payment-enabled host set ENABLE_COD=yes only after a pilot. Require sign-in and a verified account email matching checkout. Live checkout checks courier availability. An owner calls the number, verifies address and amount, then confirms or cancels in Orders → Verify COD. Stock stays reserved until handled. Review daily. Do not confirm delivery until collection is verified.

## 3. Courier updates

ENABLE_TRACKING=yes enables live polling for booked Shiprocket shipments. Arrange pickup and AWB in Shiprocket. Each pass checks up to 12 eligible records with a 15 minute minimum interval per shipment. Matching scans update tracking, dispatch and prepaid delivery. COD collection stays manual. Review unknown scans, failed pickup and return-to-origin separately.

## 4. WhatsApp

After approving a two-variable transactional template, set ENABLE_WHATSAPP=yes, WA_VERSION (Graph API version), WA_PHONE_ID, WA_TOKEN, WA_TEMPLATE and WA_LANGUAGE (defaults to en). Template body parameters are the order ID and status. Only live orders with an explicit checkout opt-in queue updates. API acceptance is not proof of delivery. Check System health and WhatsApp Manager for ambiguous results. Handle missed notifications manually and mark reviewed. No automatic resend after an uncertain response.

## 5. Cart recovery

Signed-in changes save item IDs, options and quantities. After 30 minutes of inactivity a returning customer can review a saved bag on another device with an empty bag. Current prices and stock apply. Dismiss removes the recovery entry. Entries expire after 30 days. Include this in the privacy notice. Customers with verified addresses can opt in to a single email reminder under My account → Notifications. See AUTOMATION.md. WhatsApp remains transactional.

## 6. Reports

Use the date range in Reports for monthly sales, estimated profit, margin and repeat phone counts. Inactive saved bags are a current count. Set unit costs before selling. Enter actual courier, tax and transaction fees as expenses. Figures use the original order date in Indian time. Missing costs suppress profit estimates.

## 7. Rewards

Enter a referring username when registering. Delivered merchandise earns one point per full ₹100 and each distinct referred buyer with a delivered order earns the referrer 25 points. One point saves ₹1. A coupon cannot be combined. Balances reflect qualifying order status, including reversals. Review the programme terms before launch.

## 8. Merchant feed

Only on a live, unpaused host with ENABLE_MERCHANT=yes does /merchant.xml serve a scheduled-fetch RSS feed. Variants have individual links, prices and availability. Review brand, identifiers, apparel attributes, image rights and shipping requirements before registering the URL in Merchant Center. Validate diagnostics and landing-page prices before enabling public listings. The private preview returns 404.

## Pilot

Run the test suites and follow LAUNCH.md. Validate each real provider separately during the approved restricted pilot. The release tests use fixtures, including simulated provider responses. Device testing and a controlled real transaction are outstanding.

