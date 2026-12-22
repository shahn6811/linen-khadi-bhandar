import { compile } from "./build.mjs";
import { createServer, request } from "node:http";
import { readFile } from "node:fs/promises";
await compile(true);
const port = Number(process.env.WEB_PORT || 5173);
const apiPort = Number(process.env.PORT || 4175);
const types = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  css: "text/css",
  png: "image/png",
  webmanifest: "application/manifest+json",
  svg: "image/svg+xml",
  woff2: "font/woff2",
  map: "application/json",
};
createServer(async (req, res) => {
  const { host, origin } = req.headers;
  if (
    !["127.0.0.1:" + port, "localhost:" + port].includes(host) ||
    (origin && origin !== "http://" + host)
  ) {
    res.writeHead(403);
    return res.end();
  }
  const path = req.url.split("?")[0];
  if (/^\/(api\/|photos\/|health$|webhooks\/)/.test(path)) {
    const upstream = "127.0.0.1:" + apiPort;
    const proxy = request(
      {
        hostname: "127.0.0.1",
        port: apiPort,
        path: req.url,
        method: req.method,
        headers: {
          ...req.headers,
          host: upstream,
          ...(origin ? { origin: "http://" + upstream } : {}),
        },
      },
      (response) => {
        res.writeHead(response.statusCode, response.headers);
        response.pipe(res);
      },
    );
    proxy.on("error", () => {
      res.writeHead(502);
      res.end('{"error":"Start the API server."}');
    });
    return req.pipe(proxy);
  }
  const file =
    path === "/" || path === "/shop/"
      ? "index.html"
      : path === "/admin" || path === "/admin/"
        ? "admin.html"
        : path.slice(1);
  const type = types[file.split(".").pop()];
  try {
    if (!type || !/^[a-z0-9_-]+\.(?:js\.)?[a-z0-9]+$/i.test(file))
      throw Error();
    const bytes = await readFile(new URL("../.dev/" + file, import.meta.url));
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
    res.end(bytes);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(port, "127.0.0.1", () =>
  console.log("React development server http://127.0.0.1:" + port),
);
