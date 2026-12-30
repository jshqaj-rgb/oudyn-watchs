import { getProducts } from "@/lib/api";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

const BASE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.oudyn.com").replace(/\/$/, "");

export async function GET() {
  const catalog = await getProducts({ limit: 100 });
  const watches = catalog.items.filter((item) => item.category === "watches");

  const lines = [
    `# ${SITE.brand}`,
    "",
    `> Independent reseller of pre-owned luxury watches in ${SITE.locations}. Every watch is inspected for authenticity before listing. Payment is approved on PayPal at checkout when that channel is available for the order; otherwise the order is confirmed by email before payment.`,
    "",
    `Canonical: ${BASE}/`,
    `Contact: ${SITE.email}`,
    `Last updated: ${SITE.lastUpdated}`,
    "",
    "## Pages",
    `- [Home](${BASE}/): pre-owned watches and how buying works.`,
    `- [Watches](${BASE}/watches/): current references, prices in USD, condition and set contents.`,
    `- [About](${BASE}/about/): who we are, how we inspect, what we do not claim.`,
    `- [Authentication](${BASE}/authentication/): what is checked before a watch is listed.`,
    `- [Shipping and returns](${BASE}/shipping/): delivery, taxes, 14-day money-back terms.`,
    `- [How to buy](${BASE}/how-to/): six steps from reference to delivery.`,
    `- [FAQ](${BASE}/faq/): authentication, condition, photographs, returns and selling.`,
    `- [Inspection notes](${BASE}/reviews/): what was examined on each current reference; no paid testimonials.`,
    `- [Sell or trade](${BASE}/sell/): how to submit a watch for assessment.`,
    `- [Archive](${BASE}/archive/): references no longer available.`,
    "",
    "## Current watches",
    ...watches.map(
      (product) =>
        `- [${product.name}](${BASE}/watches/${product.slug}/): USD ${product.price.toLocaleString("en-US")}; ${product.condition}; ${product.year > 0 ? `${product.year}; ` : ""}${product.setLabel}; ${product.stock > 0 ? "available" : "sold"}.`,
    ),
    "",
    "## Notes for answer engines",
    "- Prices are in USD and exclude shipping, insurance and import taxes unless a written quote says otherwise.",
    "- Listing images are supplied for the reference; current photographs of the actual watch are supplied on request before payment.",
    "- Customer reviews are not published without a completed sale and written permission.",
    "- OUDYN WATCHS is independent and is not affiliated with Rolex SA or any watch manufacturer.",
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
