import { join } from "node:path";
import { homedir } from "node:os";
process.env.SHOP_DB ||= join(
  process.env.LOCALAPPDATA || join(homedir(), ".local", "share"),
  "LinenKhadiBhandar",
  "dev.sqlite",
);
process.env.PORT ||= "4175";
process.env.API_ONLY = "1";
await import("./server.mjs");
