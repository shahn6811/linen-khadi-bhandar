# Linen Khadi Bhandar · Launch handoff

The Desktop shop is a private demo. Keep it available for practice. Use separate, persistent databases for staging and live sales. All controls below apply to the new Node and React application.

## 1. Information the owner can share

| Decision | What to provide |
| --- | --- |
| Domain and DNS | Confirm if you own **linenkhadibhandar.com**, name the registrar and DNS provider, and choose the canonical host, www redirect and staging subdomain. List existing website and email records to preserve. Domain ownership has not been verified. |
| Hosting | Name the VPS provider and India region, or give a monthly budget and permission to recommend one. Identify the person who can grant a limited deployment account and DNS access. Confirm an admin VPN network or stable trusted IP, backup destination and alert email. |
| Business identity | Legal and trading names, complete seller, pickup and return addresses with PINs, support email, phone, hours and escalation contact. Confirm applicable GST details and how invoices, refunds and credit notes will be issued with your accountant. |
| Stock | Confirm which real products are for sale. For each supply SKU, name, category, size list or cuts, colour, price in INR, quantity, packed grams per piece or metre, measurements, care and approved photos. Confirm rights to the two homepage images or remove them. |
| Delivery | Confirm prepaid checkout or the optional verified COD pilot (see FEATURES.md), each six-digit destination PIN, the single shipping fee in whole rupees including zero, expected dispatch and delivery times, packaging sizes and the return process. |
| Policies | Approve delivery, privacy, terms of sale, cancellation, exchange and refund text, including whether cut fabric is returnable. Include customer support contacts. Review the contact and policy pages from the footer. |
| Providers and pilot | Confirm account readiness, the pickup nickname, sender address, a staging inbox, a trusted pilot tester, a low-value item, payment/refund limit, delivery address and permission to run the pilot. Decide who will approve public launch. |

## 2. Private setup on the host

**Keep secrets out of chat, email, shared drives, screenshots and the ZIP.** The owner or a delegated operator should enter them in a restricted environment file or secret manager. Use separate test and live values. Never share a personal account password, card details, banking credentials or one-time codes.

| Service | Configuration |
| --- | --- |
| [Razorpay](https://razorpay.com/docs/api/payments/payment-links/) | Activate the merchant account, complete verification and confirm settlements and Payment Links. Enter RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET for the matching mode. Use a different RAZORPAY_WEBHOOK_SECRET for each environment. |
| [Razorpay callbacks](https://razorpay.com/docs/webhooks/payment-links/) | Register HTTPS POST at **https://YOUR-HOST/webhooks/razorpay** for payment_link.paid, payment_link.cancelled and payment_link.expired. Choose the matching webhook secret. Confirm successful delivery. The app verifies the raw request and checks amount, reference, currency and status with Razorpay. |
| [Shiprocket](https://apidocs.shiprocket.in/) | Set up a dedicated API user, a verified pickup location and a funded account. Set SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD, SHIPROCKET_PICKUP and PICKUP_PIN. The pickup nickname must match the account exactly. |
| [Resend](https://resend.com/features/email-api) | Verify your sender domain using the supplied DNS records. Set RESEND_API_KEY with sending permissions, MAIL_FROM and a controlled TEST_EMAIL. Check the test inbox and provider delivery results. |
| Store | Set SHOP_DB, PUBLIC_ORIGIN, DELIVERY_PINS and SHIPPING_INR. The origin must be the exact HTTPS URL without a trailing slash. STORE_CONTACT and STORE_POLICIES are initial defaults. Check the actual saved values in Settings after changing modes. |
| Owner | Create a fresh owner locally for each new database. Use a password manager. Enroll a separate authenticator for the live host, configure ADMIN_TOTP_FILE and keep a private recovery copy separate from the database. |

## 3. Release sequence

1. Back up the preview and verify an independent restored copy. Use the README to create a clean candidate. Run prepare:store twice with different destinations to create staging and live copies. In Store rules, set seller details for receipts before preparing copies. The clean copy carries receipt settings and unit costs, resets COD and omits samples. Review real stock against the physical shop after demo orders. Transfer the files over a private channel.
2. Create the new owner and approve store content on a private connection before switching the candidate from demo to test or live. Leave checkout paused during configuration. The first gateway startup pins the database to that environment. A pinned file cannot be reopened as a demo. A live copy cannot contain samples, preview banners or demo or test orders.
3. Install Node 24 and the application on a single persistent VPS. Use the included systemd and nginx templates in RUNBOOK.md. Validate HTTPS, service restarts, backups, monitoring, restricted administrator access and a restore rehearsal. The pilot allowlist stays in place until launch.
4. With SHOP_MODE=test run real Razorpay test payments and check receipts, retries, expiry, failed payments and refunds. Verify email. Test mode does not book parcels. Keep public checkout closed.
5. Check the intended live configuration locally on the host. Run the following as the service user with the protected environment loaded. The checker uses read-only database access, prints configuration labels and makes no provider calls.

```sh
node backend/scripts/check-launch.mjs
```

6. After owner approval for a restricted pilot, set SHOP_MODE=live, NODE_ENV=production and LAUNCH_APPROVED=yes. Start with the pilot network restrictions in force. Verify the real fee, PINs, policy, stock, account security and banner photos. Enable checkout in Settings only for the supervised pilot.
7. Complete a low-value paid order and full refund. On a separate order, confirm real Shiprocket availability, book one parcel, obtain the AWB and arrange pickup in Shiprocket. Confirm delivery, tracking, email, accounting and settlement. The order summary is a receipt for review. Use your approved invoicing system for tax documents.
8. After sign-off change only the storefront pilot allowlist, keep the admin network controls, reload the tested proxy and monitor the first orders. To interrupt sales use **Settings → Pause checkout** and restore the pilot allowlist. Continue reconciliation of existing links and shipments.

## 4. What has been verified

The local release passed 33 backend tests and the Edge browser suite using isolated stores. These include the home slider, mobile product selection, owner sign-in, password rotation, stock and prices, terms, checkout, signed payment events, lost-link recovery, expiry, shipping, tracking and refunds. Provider calls were simulated. A private Windows backup was restored and checked separately.

External accounts, actual deliveries, hosting, HTTPS, backups off-site, the owner's physical phone, traffic capacity on the chosen host and independent security assurance still require verification. The launch checker evaluates configuration and stored data. It cannot establish that private credentials work or that a provider has approved your business.

