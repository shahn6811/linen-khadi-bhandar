// Admin and shop share one ordering rule so the preview stays accurate.
export function eligible(p) {
  return (
    !!p?.active &&
    !!p.image &&
    p.options.some((key) =>
      p.fabric ? p.stock.roll >= Number(key) : p.stock[key] > 0,
    )
  );
}
export function featured(products, ids = []) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const pinned = ids.map((id) => byId.get(id)).filter(eligible);
  const automatic = products
    .filter((p) => eligible(p) && !ids.includes(p.id))
    .sort((a, b) => a.rank - b.rank);
  return [...pinned, ...automatic].slice(0, 6);
}
