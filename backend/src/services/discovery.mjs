import { settings } from "./settings.mjs";
import { storefrontProducts } from "./catalog.mjs";
import { published } from "./members.mjs";
import { db } from "../db.mjs";
import { origin, mode } from "../config.mjs";
const escape = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const url = (p) => origin + "/shop/?product=" + encodeURIComponent(p.id);
export async function discovery(req, res) {
  const pathname = new URL(req.url, origin || "http://localhost").pathname;
  if (
    pathname === "/merchant.xml" &&
    mode === "live" &&
    process.env.ENABLE_MERCHANT === "yes" &&
    !(await settings()).paused
  ) {
    const validPhotos = new Set(
      (await db.prepare("SELECT id FROM photos WHERE length(image)>0").all()).map(
        (r) => r.id,
      ),
    );
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.end(
      merchantFeed(
        (await storefrontProducts()).filter((p) => validPhotos.has(p.image)),
        (await settings()).brand,
      ),
    );
    return true;
  }
  if (pathname === "/robots.txt") {
    res.setHeader("Content-Type", "text/plain");
    res.end(
      "User-agent: *\n" +
        (mode === "live"
          ? "Disallow: /admin\nDisallow: /api/\nSitemap: " +
            origin +
            "/sitemap.xml"
          : "Disallow: /") +
        "\n",
    );
    return true;
  }
  if (pathname === "/sitemap.xml" && mode === "live") {
    res.setHeader("Content-Type", "application/xml");
    res.end(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        [origin + "/shop/", ...(await storefrontProducts()).map(url)]
          .map((v) => "<url><loc>" + escape(v) + "</loc></url>")
          .join("") +
        "</urlset>",
    );
    return true;
  }
}
export async function metadata(bytes, request, res) {
  if (mode === "demo") return bytes;
  const parsed = new URL(request, origin || "http://localhost");
  const store = await settings();
  const brand = store.brand || "Linen Khadi Bhandar";
  const hasProduct = parsed.searchParams.has("product");
  if (mode !== "live") {
    if (!hasProduct) return bytes;
    const sku = parsed.searchParams.get("product");
    const found = (await storefrontProducts()).some((v) => v.id === sku);
    if (!found && res) {
      res.statusCode = 404;
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      return Buffer.from(
        bytes
          .toString()
          .replace(
            /<title>.*?<\/title>/,
            () => `<title>Product not found | ${escape(brand)}</title>`,
          ),
      );
    }
    return bytes;
  }
  if (!hasProduct) {
    const org = {
      "@context": "https://schema.org",
      "@type": "ClothingStore",
      name: brand,
      url: origin + "/shop/",
      image: origin + "/shop512.png",
      ...(store.location ? { address: store.location } : {}),
      ...(store.phone ? { telephone: store.phone } : {}),
    };
    const meta = [
      `<link rel="canonical" href="${escape(origin + "/shop/")}">`,
      `<meta property="og:type" content="website">`,
      `<meta property="og:title" content="${escape(brand)}">`,
      `<meta property="og:description" content="${escape((store.story || "Linen & khadi fabrics and ready-made garments.").slice(0, 180))}">`,
      `<meta property="og:image" content="${escape(origin + "/shop512.png")}">`,
      `<meta property="og:url" content="${escape(origin + "/shop/")}">`,
      `<meta name="twitter:card" content="summary_large_image">`,
      `<script type="application/ld+json">${JSON.stringify(org).replaceAll("<", "\\u003c")}</script>`,
    ].join("");
    return Buffer.from(
      bytes
        .toString()
        .replace(/<title>.*?<\/title>/, () => `<title>${escape(brand)}</title>`)
        .replace("</head>", () => meta + "</head>"),
    );
  }
  const sku = parsed.searchParams.get("product");
  const p = (await storefrontProducts()).find((v) => v.id === sku);
  if (!p) {
    if (res) {
      res.statusCode = 404;
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
    }
    return Buffer.from(
      bytes
        .toString()
        .replace(/<title>.*?<\/title>/, () => `<title>Product not found | ${escape(brand)}</title>`)
        .replace("</head>", () => `<meta name="robots" content="noindex"></head>`),
    );
  }
  const variant = parsed.searchParams.get("variant");
  const selected = p.options.includes(variant) ? variant : null;
  const available = (selected ? [selected] : p.options).some((v) =>
    p.fabric ? p.stock.roll >= Number(v) : p.stock[v] > 0,
  );
  const price = p.price * (p.fabric ? Number(selected || p.options[0]) : 1);
  const canonicalUrl = url(p);
  const approved = (await published()).get(p.id) || [];
  const json = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.name,
      sku: p.id,
      description: p.description || p.name,
      image: origin + p.image,
      offers: {
        "@type": "Offer",
        url: canonicalUrl + (selected ? "&variant=" + encodeURIComponent(selected) : ""),
        price,
        priceCurrency: "INR",
        availability: "https://schema.org/" + (available ? "InStock" : "OutOfStock"),
      },
      ...(approved.length
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: Number(
                (
                  approved.reduce((s, r) => s + r.stars, 0) / approved.length
                ).toFixed(1),
              ),
              reviewCount: approved.length,
            },
            review: approved.slice(0, 5).map((r) => ({
              "@type": "Review",
              reviewRating: {
                "@type": "Rating",
                ratingValue: r.stars,
                bestRating: 5,
              },
              reviewBody: r.body,
              datePublished: String(r.at || "").slice(0, 10),
            })),
          }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: brand, item: origin + "/shop/" },
        { "@type": "ListItem", position: 2, name: p.fabric ? "Fabrics" : "Ready-made", item: origin + "/shop/?collection=" + (p.fabric ? 1 : 2) },
        { "@type": "ListItem", position: 3, name: p.name, item: canonicalUrl },
      ],
    },
  ];
  const tags = [
    `<link rel="canonical" href="${escape(canonicalUrl)}">`,
    `<meta property="og:type" content="product">`,
    `<meta property="og:title" content="${escape(p.name + " | " + brand)}">`,
    `<meta property="og:description" content="${escape((p.description || p.name).slice(0, 180))}">`,
    `<meta property="og:image" content="${escape(origin + p.image)}">`,
    `<meta property="og:url" content="${escape(canonicalUrl)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<script type="application/ld+json">${JSON.stringify(json).replaceAll("<", "\\u003c")}</script>`,
  ].join("");
  return Buffer.from(
    bytes
      .toString()
      .replace(/<title>.*?<\/title>/, () => `<title>${escape(p.name + " | " + brand)}</title>`)
      .replace("</head>", () => tags + "</head>"),
  );
}

export function merchantFeed(products, brand) {
  const tag = (name, value) =>
    "<g:" + name + ">" + escape(String(value)) + "</g:" + name + ">";
  const entries = products
    .filter((p) => p.active && !p.sample && p.image?.startsWith("/photos/"))
    .flatMap((p) =>
      p.options.map((v) => {
        const available = p.fabric ? p.stock.roll >= Number(v) : p.stock[v] > 0;
        const size = v + (p.fabric ? " m" : "");
        const title = p.name + " · " + size;
        return (
          "<item>" +
          tag("id", p.id + "-" + v) +
          tag("item_group_id", p.id) +
          tag("title", title) +
          tag("description", p.description || title) +
          tag("link", url(p) + "&variant=" + encodeURIComponent(v)) +
          tag("image_link", origin + p.image) +
          tag("availability", available ? "in_stock" : "out_of_stock") +
          tag(
            "price",
            (p.price * (p.fabric ? Number(v) : 1)).toFixed(2) + " INR",
          ) +
          tag("color", p.color) +
          tag("size", size) +
          tag("condition", "new") +
          "</item>"
        );
      }),
    );
  return (
    '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>' +
    escape(brand) +
    "</title><link>" +
    escape(origin) +
    "/shop/</link><description>Catalogue</description>" +
    entries.join("") +
    "</channel></rss>"
  );
}
