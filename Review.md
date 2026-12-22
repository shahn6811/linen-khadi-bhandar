# Windows store review · Private release

The customer store and manager are running in **demo** mode in the Desktop LKB-Mobile folder. The app is bound to 127.0.0.1 on port 4174. Windows links are [shop](http://127.0.0.1:4174/shop/) and [manager](http://127.0.0.1:4174/admin/).

## What passed

A clean dependency install and build matched the installed release. All 19 Node tests and all three Edge workflows passed using isolated stores. The app was restarted and its health, catalogue, owner login page, scanner asset, bilingual search and installability were rechecked. Pre-update and post-update database backups passed integrity checks. Counts stayed at 111 products, 122 photos, 276 stock rows, three orders and one owner.

| Feature | Evidence |
| --- | --- |
| Accounts and delivery | Registered, saved an address, signed out and back in, filled checkout, tracked an order and kept guest checkout working. |
| Coupons | Verified minimum and expiry, a changed quote, stock rollback and a ₹1,000 basket reduced to ₹900 with ₹45 shipping. |
| Ratings | Tested delivery eligibility, pending moderation, approval, public display and hiding. |
| Alerts | Verified stock and incoming order triggers with a browser notification test receiver. No real notifications sent. |
| Inventory | Duplicated a product as hidden with a separate image. Tested bulk price and quantity changes and rollback of conflicting edits. |
| Barcode | Matched a generated SKU QR from a file and a synthetic camera stream. Manual SKU search remains available. |
| Reporting | Verified ₹945 collected less ₹300 product cost and a ₹45 expense gives ₹600 estimated profit. |
| Staff | Stock and dispatch accounts completed separate tasks. Tested permission boundaries and immediate revocation. |
| Mobile | Customer and manager practice workflows at 320, 390, 768 and 1440 pixels. All five new manager panels opened without horizontal overflow in English and Hindi at 320, 390 and 1440 pixels. |

## Remaining real-world checks

* Physical phone installation, real camera focus and operating system notifications remain unverified. Tailscale Serve is not configured. Phone access depends on that private connection. Alerts run while the apps are open. Closed-app push is not included.
* Enter costs before new orders for complete profit estimates. Historic orders with unknown costs display an incomplete estimate. Confirm whether Linen Kurta White should be sold as fabric at ₹400 per metre.
* Hindi covers core workflows. Some guidance, error text, saved catalogue content and provider screens still use English. Customer self-service password recovery and email verification are not included.
* Public hosting, live payments, delivery and outbound email are deferred by request. Razorpay and Shiprocket tests used simulated providers. Before taking payments, complete the 21 configuration and release checks in the launch runbook, run real staging transactions, confirm courier amounts and obtain pilot approval. Keep secrets outside the application. 

