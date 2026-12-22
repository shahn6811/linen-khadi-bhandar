export function Brand({ name = "" }) {
  const words = name.trim().split(/\s+/);
  const suffix = words.length > 1 ? words.pop() : "";
  return (
    <div className="wordmark" title={name}>
      {words.join(" ")}
      {suffix && <small>{suffix.toUpperCase()}</small>}
    </div>
  );
}
