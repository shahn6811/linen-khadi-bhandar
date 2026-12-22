export function check(ok, message = "Check your order details") {
  if (!ok) throw new Error(message);
}
export function requireValue(ok, message) {
  if (!ok) throw new Error("Admin: " + message);
}
