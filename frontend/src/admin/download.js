export function download(rows, shop) {
  const header = shop
    ? ["SKU", "Name", "Colour", "Price INR", "Variant", "Available", "Visible"]
    : [
        "Order",
        "Date",
        "Status",
        "Payment mode",
        "Total INR",
        "Shipping INR",
        "Tracking",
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
        o.mode,
        o.total,
        o.shipping,
        o.tracking,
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
