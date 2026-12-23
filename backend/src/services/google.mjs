import { randomBytes, createHash } from "node:crypto";
import { settings } from "./settings.mjs";
import { origin } from "../config.mjs";
import { customer, signCustomer } from "./members.mjs";
const flows = new Map();
const secret = () => randomBytes(32).toString("base64url");
export async function google(req, res) {
  const config = await settings();
  const redirect = (path) => {
    res.statusCode = 302;
    res.setHeader("Location", path);
    res.end();
  };
  const failed = () => redirect("/shop/?auth=failed");
  if (!config.features.googleLogin || !config.googleReady || (await customer(req)))
    return failed();
  const callback = origin + "/api/google/callback",
    client_id = process.env.GOOGLE_CLIENT_ID;
  const url = new URL(req.url, origin);
  const cookie = (v) =>
    res.setHeader(
      "Set-Cookie",
      "__Host-lkbflow=" +
        v +
        "; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=" +
        (v ? 300 : 0),
    );
  for (const [k, v] of flows) if (v.expires < Date.now()) flows.delete(k);
  if (url.pathname === "/api/google/start") {
    if (flows.size >= 500) return failed();
    const state = secret(),
      verifier = secret(),
      browser = secret();
    flows.set(state, { verifier, browser, expires: Date.now() + 300000 });
    cookie(browser);
    return redirect(
      "https://accounts.google.com/o/oauth2/v2/auth?" +
        new URLSearchParams({
          client_id,
          redirect_uri: callback,
          response_type: "code",
          scope: "openid email",
          state,
          code_challenge_method: "S256",
          code_challenge: createHash("sha256")
            .update(verifier)
            .digest("base64url"),
          prompt: "select_account",
        }),
    );
  }
  const state = url.searchParams.get("state"),
    flow = flows.get(state);
  if (
    url.pathname !== "/api/google/callback" ||
    !flow ||
    !req.headers.cookie?.split(/; */).includes("__Host-lkbflow=" + flow.browser)
  )
    return failed();
  flows.delete(state);
  cookie("");
  const code = url.searchParams.get("code");
  if (!code) return failed();
  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        code,
        code_verifier: flow.verifier,
        redirect_uri: callback,
        grant_type: "authorization_code",
      }),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return failed();
    const { access_token } = await response.json();
    if (!access_token) return failed();
    const profile = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: { Authorization: "Bearer " + access_token },
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!profile.ok) return failed();
    const { email, email_verified, sub } = await profile.json();
    if (
      email_verified !== true ||
      typeof sub !== "string" ||
      !sub ||
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 180
    )
      return failed();
    await signCustomer(req, res, email.toLowerCase(), sub);
    return redirect("/shop/?auth=success");
  } catch {
    return failed();
  }
}
