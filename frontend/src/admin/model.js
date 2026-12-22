export const labels = {
  "cod-review": "Verify COD",
  "cod-due": "Cash on delivery",
  submitting: "Submitting",
  refunded: "Refunded",
  refunding: "Refund pending",
  "refund-failed": "Refund failed",
  "refund-review": "Review refund",
  paid: "Paid",
  pending: "Pending",
  expired: "Expired",
  failed: "Failed",
  "test-paid": "New",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  "test-refunded": "Refunded",
};
export const actions = {
  "cod-review": ["cod-due", "cancelled"],
  "cod-due": ["packed", "cancelled"],
  paid: ["packed"],
  "test-paid": ["packed", "cancelled", "test-refunded"],
  packed: ["shipped", "cancelled", "test-refunded"],
  shipped: ["delivered", "test-refunded"],
  delivered: ["test-refunded"],
};
export const verbs = {
  "cod-due": "Confirm buyer by phone",
  packed: "Mark packed",
  shipped: "Mark shipped",
  delivered: "Mark delivered",
  cancelled: "Cancel order",
  "test-refunded": "Refund test order",
};
export const stock = (p) =>
  (p.fabric
    ? Object.values(p.stock)
    : p.options.map((size) => p.stock[size] || 0)
  ).reduce((a, b) => a + b, 0);
export const low = (p) =>
  p.active && stock(p) <= (p.fabric ? Math.min(...p.options.map(Number)) : 3);
export const date = (s) =>
  new Date(s).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
