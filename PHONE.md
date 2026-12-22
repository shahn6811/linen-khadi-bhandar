# Use Shop manager on your phone

The shop runs on your PC. The address 127.0.0.1 always means the device you are holding, so use the private connection below for a separate phone. The launcher is optional. It does not publish the website.

1. On Windows, open http://127.0.0.1:4174/admin and set your owner password if prompted. Use start.cmd if the local shop is stopped.
2. Install [Tailscale](https://tailscale.com/download) on Windows and on your Android phone or iPhone. Connect both to the same personal account. Use your own trusted devices. Keep the Windows PC awake and online.
3. Double-click phone.cmd beside start.cmd. The first time, follow any Tailscale prompts to enable HTTPS and Serve. Use a personal network with MagicDNS and an unused HTTPS port 8443. The device name can appear in public certificate records. Do not use Funnel.
4. Wait until Serve reports the private address is available. Scan the QR code or type the printed https address ending in /admin into the phone browser. Sign in with the shop password. Bookmark the address or use Add to Home Screen.
5. Press Ctrl+C in the phone window when finished. If it closes abruptly the temporary permission expires within a minute. Run phone.cmd again to reconnect.

## Managing the shop

- The gear opens Store settings. Update the shop name, banners, contact, delivery fee, PINs and policies. Pause checkout while updating the range if necessary.
- Products opens full product details, photos, pricing, sizing and visibility. Choose Take cover photo or upload an existing JPEG, PNG or WebP. Choose Add detail photo for up to three more.
- Stock opens just the quantities. Tap plus or minus for one piece or half a metre. Enter any valid total directly. Tap Update stock to save.
- Orders opens customer, payment and delivery information. Tap a phone number to open the phone dialler. New orders and To ship show filtered queues. Data refreshes every 20 seconds while the list is visible and no editor is open.
- Use the download icon to save the filtered list as a CSV. Keep customer records private.

The launcher only works for the local demo. The Windows app accepts the configured Tailscale HTTPS hostname and matching login during an active session. Keep .phone-access.json private. It sits beside the database. If a connection fails, check that both apps are connected, HTTPS is enabled and the printed hostname matches the URL. The actual hosted store should use its configured HTTPS address and administrative VPN rules.

[Tailscale Serve documentation](https://tailscale.com/docs/features/tailscale-serve)
