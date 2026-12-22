# Customer access and rollout

## Private trial

Open My account. Continue with email sends a six-digit code that expires after ten minutes. In Windows preview, open %LOCALAPPDATA%\LinenKhadiBhandar\preview-mail on the host PC. Use fictional email addresses. Anyone with access to this test mailbox can read preview codes. The phone does not receive email or SMS from the preview.

Enter the code to create a customer account or return to the customer record linked to the verified email. Accounts created with email receive an automatic username. For an existing password account without verified email, sign in with your username first and verify your email in Account security. Otherwise a new email creates a separate account. Forgot password opens a separate reset screen. Guest checkout remains available. Use an account for rewards, COD and self-service order requests.

## Store settings

Save changes in Admin → Store settings. Shopping features controls comparison, coupons, guest checkout, the map link, email codes, Google sign-in and courier estimates. Pages refresh on the next data update. Coupon codes and guest ordering are checked again on the server. Existing orders retain their historical discounts.

Keep the public shop telephone, support email and exact Google Maps share link in these settings. The sender address for transactional email is configured separately. For a general estimate set delivery days in Store rules. An empty PIN list in preview checks format only. A populated list limits delivery to selected PINs. In live mode the item and checkout estimates use the delivery PIN and weight. The fastest valid Shiprocket transit estimate is indicative. Checkout checks availability again for the final parcel before starting payment.

## Provider pilot

- Configure a verified sender in Resend and the host's MAIL_FROM and RESEND_API_KEY. Staging restricts email to TEST_EMAIL. Confirm OTP arrival, expiry and returning accounts on a controlled address. SMS is not configured.
- For Google create a Web application OAuth client. Register the exact HTTPS PUBLIC_ORIGIN followed by /api/google/callback. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET privately and restart. Keep the button disabled until the host is ready. The button appears only when configured and enabled. This flow accepts verified @gmail.com addresses. Check returning account, cancellation and browser redirects on Android and iPhone. Google setup guidance is at https://developers.google.com/identity/openid-connect/openid-connect
- Test Shiprocket courier coverage and actual prices with the real pickup PIN and packed product weights. A PIN passing syntax checks alone does not imply coverage.
- Follow LAUNCH.md for Razorpay. Use separate staging and live stores. Test the hosted Payment Link, declined payment, late confirmation, signed webhook, checkout return, inventory and refund. Keep demo checkout separate from real money.

## Phone checklist

Use HTTPS and install each app separately. On iPhone or iPad use Safari → Share → Add to Home Screen, then open the installed app. Sign in and enable background alerts in Notifications. If blocked, allow notifications in site and OS settings first. Test device notification checks display only. Verify an actual background order alert from a second device with the app closed. Keep Windows and the private network connection online while using this preview. Checkout and updates require network access.

