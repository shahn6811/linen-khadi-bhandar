export function download(rows, shop) {
  const header = shop
    ? ["SKU", "Name", "Colour", "Price INR", "Variant", "Available", "Visible"]
    : [
        "Order",
        "Date",
        "Status",
        "Fulfilment",
        "Payment method",
        "Payment mode",
        "Discount INR",
        "Coupon",
        "Shipping INR",
        "Total INR",
        "Tracking",
        "Note",
      ];
  const parts = shop
    ? rows.flatMap((p) =>
        Object.entries(p.stock).map(([variant, n]) => [
          p.id,
          p.name,
          p.color,
          p.price,
          variant,
          n,
          p.active,
        ]),
      )
    : rows.map((o) => [
        o.id,
        o.date,
        o.status,
        o.pickup ? "pickup" : "delivery",
        o.cod ? (o.pickup ? "pay-at-counter" : "cod") : "prepaid",
        o.mode,
        o.discount || 0,
        o.coupon || "",
        o.shipping,
        o.total,
        o.tracking,
        o.note || "",
      ]);
  const csv = [header, ...parts]
    .map((row) =>
      row
        .map(
          (x) =>
            '"' +
            String(x ?? "")
              .replace(/^([\s=+@-])/, "'$1")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv" }));
  a.download = (shop ? "stock" : "orders") + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
