import { execFileSync, spawn } from "node:child_process";
import { writeFileSync, readFileSync, unlinkSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { permit } from "../backend/src/paths.mjs";
import qr from "./phone-qr.cjs";
const base = "http://127.0.0.1:4174";
const key = randomUUID();
async function main() {
  const info = await fetch(base + "/api/admin/session")
    .then((r) => r.json())
    .catch(() => null);
  if (!info || typeof info.setup !== "boolean")
    throw Error("Start the shop with start.cmd before connecting your phone.");
  if (info.setup)
    throw Error(
      "Create the owner password on this PC first at " + base + "/admin",
    );
  const settings = await fetch(base + "/api/settings").then((r) => r.json());
  if (settings.mode !== "demo")
    throw Error("Use the configured HTTPS host for test or live mode.");
  const binary =
    process.platform === "win32"
      ? "C:/Program Files/Tailscale/tailscale.exe"
      : "tailscale";
  let status;
  try {
    status = JSON.parse(
      execFileSync(binary, ["status", "--json"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }),
    );
  } catch {
    throw Error(
      "Install Tailscale on Windows and your phone and sign into the same private account. See PHONE.md.",
    );
  }
  const login = status.User?.[status.Self?.UserID]?.LoginName;
  const dns = status.Self?.DNSName?.replace(/\.$/, "");
  if (
    status.BackendState !== "Running" ||
    !login ||
    !dns ||
    !dns.endsWith(".ts.net")
  )
    throw Error(
      "Connect Tailscale on this PC with a personal login and enable MagicDNS.",
    );
  if (existsSync(permit) && JSON.parse(readFileSync(permit)).until > Date.now())
    throw Error(
      "A private phone window is already active. If it was closed, wait one minute.",
    );
  const host = dns + ":8443";
  const url = "https://" + host + "/admin";
  console.log(
    "Private phone preview. Only scan after Tailscale confirms Serve is running.\n" +
      url,
  );
  qr.generate(url, { small: true });
  console.log("Keep this window open. Press Ctrl+C to finish.");
  const update = () =>
    writeFileSync(
      permit,
      JSON.stringify({ key, host, login, until: Date.now() + 60000 }),
      { mode: 0o600 },
    );
  update();
  const timer = setInterval(update, 20000);
  const stop = () => {
    clearInterval(timer);
    try {
      if (JSON.parse(readFileSync(permit)).key === key) unlinkSync(permit);
    } catch {}
  };
  process.on("exit", stop);
  const cli = spawn(binary, ["serve", "--https=8443", base], {
    stdio: "inherit",
  });
  process.once("SIGINT", () => {
    stop();
    cli.kill();
  });
  cli.once("exit", (code) => {
    stop();
    process.exitCode = code || 0;
  });
  cli.once("error", () => {
    stop();
    console.error("Could not launch Tailscale Serve.");
  });
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
