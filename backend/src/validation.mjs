export function check(ok, message = "Check your order details") {
  if (!ok) throw Object.assign(new Error(message), { public: true });
}
export function requireValue(ok, message) {
  if (!ok) throw Object.assign(new Error("Admin: " + message), { public: true });
}
