export async function api(path, data) {
  const res = await fetch(
    "/api/admin/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const json = await res.json();
  if (!res.ok) throw Error(json.error);
  return json;
}
