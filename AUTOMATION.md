# Returns, refunds and bag reminders

## Try the private Windows preview

Use fictional data. Keep the server running. The preview creates simulated return bookings and payout results. It never requests a real pickup, sends a payout or calls the live email provider for reminders.

1. Sign in as a customer before ordering. For a COD trial set a positive COD maximum in Admin → Store rules. In checkout select Cash on delivery. In Admin → Orders pack the practice order, add tracking, mark it shipped and confirm cash collection on delivery.
2. In My account → My orders select Return or exchange, choose the full return and give a reason. In Admin → Requests check the order and approve. Reopen Requests to see the simulated pickup. An exchange requests only the selected line. Cancellations do not request pickup.
3. After checking the returned goods and amount, tick the inspection box and select Simulate COD refund. Refresh Requests and check the completed status, simulated reference and restored stock. The customer can see the result under My orders.
4. Verify a test email in Account security. In Notifications opt in to bag reminders. Add an available product and leave the signed-in bag untouched for 30 minutes. Keep checkout enabled. The worker runs every minute. Look for a text file in %LOCALAPPDATA%\LinenKhadiBhandar\preview-mail or the configured LKB_TEST_MAILBOX. The private mailbox is temporary. To stop reminders uncheck the same setting. Admin → System health shows each consent record's latest state.

## Before enabling any real provider

All three switches are off by default. Enable each separately on the private production pilot only after approval. Store credentials in the host's secret manager. Use a single application worker per database. Reconcile external bookings and money transfers before starting automation on a restored database.

- **Shiprocket** uses the configured courier login. Set ENABLE_REVERSE=yes and RETURN_ADDRESS_JSON to a JSON object with name, address, city, state, pin, email, phone and default length, breadth and height in cm. Verify the default box is suitable and the product weights are accurate before approval. Approval requests pickup at the original delivery address. Only a confirmed booking with a shipment, AWB and pickup confirmation is marked scheduled. If marked review, search the displayed order reference in Shiprocket. Confirm or arrange collection there. Declining a case does not cancel an existing booking. The operator verifies physical receipt.
- **RazorpayX** requires Payout Links access, a funded account, RZX_KEY_ID, RZX_KEY_SECRET, RZX_ACCOUNT and ENABLE_COD_REFUNDS=yes. Use the original verified checkout email. The owner authorizes a full payout including delivery after inspection. The customer completes their payment details on Razorpay's hosted page. The worker polls existing links. Only a matching processed link closes the case and restores stock. Pending requests retain the stock deduction. A timeout during creation goes to review without automatic resubmission. Search RazorpayX by the case receipt, then enter the existing payout link ID in Requests to reconcile. If no link exists or it expired, contact the provider and resolve the exception before arranging a replacement. Never pay twice. Partial refunds are outside this workflow.
- **Resend** uses MAIL_FROM, RESEND_API_KEY and PUBLIC_ORIGIN with ENABLE_CART_EMAIL=yes. Only verified opt-ins with an available saved bag updated after consent are eligible. A single email is attempted after 30 minutes and before 24 hours. A later order, an empty bag, paused checkout or opt-out suppresses it. Messages use the selected language and link to the shop. Sign in with the same account to recover the bag. Review sender policies, disclosures and unsubscribe requirements before launch. Accepted means the provider accepted the message. Check actual inbox delivery separately.

External integrations were tested with simulated responses. Real provider access, delivery, collection and settlement remain unverified.

