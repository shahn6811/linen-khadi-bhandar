export async function api(path, data) {
  const isPost = data !== undefined;
  const maxAttempts = isPost ? 1 : 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch("/api/admin/" + path, {
        ...(isPost
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            }
          : {}),
        signal: controller.signal,
      });
      const reqId = res.headers.get("x-request-id");
      const ref = reqId ? ` (ref: ${reqId.slice(0, 8)})` : "";
      if (res.status === 401) throw Error("Sign in again.");
      if (!isPost && [502, 503].includes(res.status) && attempt < maxAttempts) {
        clearTimeout(timer);
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      const json = await res.json().catch(() => {
        throw Error(`Store unavailable (HTTP ${res.status})${ref}. Please retry.`);
      });
      if (!res.ok)
        throw Error(
          (json.error || `Request failed (HTTP ${res.status})`) +
            (res.status >= 500 ? ref : ""),
        );
      return json;
    } catch (e) {
      if (controller.signal.aborted)
        throw Error("Request timed out. Please retry in a moment.");
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }
}
