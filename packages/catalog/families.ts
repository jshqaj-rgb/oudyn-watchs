/**
 * Catalogue taxonomy derived from the product data itself.
 * Nothing here lists individual products: every family, brand and case fact
 * is read from the name or the description the backend already returns.
 */

export type Family = {
  handle: string;
  title: string;
  statement: string;
  description: string;
};

const BRANDS: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /^劳力士/, name: "Rolex" },
  { pattern: /^百达翡丽/, name: "Patek Philippe" },
  { pattern: /^爱彼/, name: "Audemars Piguet" },
  { pattern: /^江诗丹顿/, name: "Vacheron Constantin" },
  { pattern: /^欧米茄/, name: "Omega" },
  { pattern: /^卡地亚/, name: "Cartier" },
  { pattern: /^万国/, name: "IWC" },
  { pattern: /^帝舵/, name: "Tudor" },
  { pattern: /^浪琴/, name: "Longines" },
  { pattern: /^宝珀/, name: "Blancpain" },
  { pattern: /^宝玑/, name: "Breguet" },
  { pattern: /^积家/, name: "Jaeger-LeCoultre" },
  { pattern: /^朗格/, name: "A. Lange & Söhne" },
  { pattern: /^萧邦/, name: "Chopard" },
  { pattern: /^伯爵/, name: "Piaget" },
  { pattern: /^百年灵/, name: "Breitling" },
  { pattern: /^真力时/, name: "Zenith" },
  { pattern: /^宇舶/, name: "Hublot" },
  { pattern: /^沛纳海/, name: "Panerai" },
  { pattern: /^泰格豪雅|^豪雅/, name: "TAG Heuer" },
];

export function splitProductName(raw: string): { brand: string; model: string; name: string } {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) return { brand: "", model: "Untitled reference", name: "Untitled reference" };

  for (const brand of BRANDS) {
    if (!brand.pattern.test(name)) continue;
    const model = name.replace(brand.pattern, "").trim() || name;
    return { brand: brand.name, model, name: `${brand.name} ${model}`.trim() };
  }

  const latin = name.match(/^(Rolex|Tudor|Omega|Cartier|Panerai|Breitling|IWC|Zenith|Hublot|Longines)\b/i);
  if (latin) {
    const model = name.slice(latin[0].length).trim();
    if (model) return { brand: latin[0].replace(/\b\w/g, (c) => c.toUpperCase()), model, name };
  }

  return { brand: "", model: name, name };
}

type FamilyRule = { handle: string; title: string; statement: string; test: RegExp };

/** Ordered most specific first. Handles are the URL segment under /collections. */
const FAMILY_RULES: FamilyRule[] = [
  { handle: "deepsea", title: "Deepsea", statement: "The deepest-rated case in the range", test: /deepsea/i },
  { handle: "sea-dweller", title: "Sea-Dweller", statement: "Dive references with a helium escape valve", test: /sea-dweller/i },
  { handle: "submariner", title: "Submariner", statement: "Dive references with a rotating bezel", test: /submariner/i },
  { handle: "gmt-master-ii", title: "GMT-Master II", statement: "Two time zones and a 24-hour bezel", test: /gmt-master/i },
  { handle: "daytona", title: "Cosmograph Daytona", statement: "Chronograph references", test: /daytona/i },
  { handle: "yacht-master", title: "Yacht-Master", statement: "Sailing and regatta references", test: /yacht-master/i },
  { handle: "sky-dweller", title: "Sky-Dweller", statement: "Annual calendar with a second time zone", test: /sky-dweller/i },
  { handle: "explorer-ii", title: "Explorer II", statement: "Fixed 24-hour bezel and a second time zone", test: /explorer\s*(ii|2)/i },
  { handle: "explorer", title: "Explorer", statement: "Time-only references built for legibility", test: /explorer/i },
  { handle: "land-dweller", title: "Land-Dweller", statement: "Integrated-bracelet references", test: /land-dweller/i },
  { handle: "day-date", title: "Day-Date", statement: "Day and date, in precious metal", test: /day-date/i },
  { handle: "lady-datejust", title: "Lady-Datejust", statement: "Smaller Datejust references", test: /lady-datejust/i },
  { handle: "datejust", title: "Datejust", statement: "Date at three, on an Oyster or Jubilee bracelet", test: /datejust/i },
  { handle: "oyster-perpetual", title: "Oyster Perpetual", statement: "The plain Oyster case, no date", test: /oyster perpetual/i },
  { handle: "air-king", title: "Air-King", statement: "The 40 mm pilot's dial", test: /air-king/i },
  { handle: "1908", title: "1908", statement: "Dress references on a leather strap", test: /1908/i },
  { handle: "padellone", title: "Padellone", statement: "Collector references", test: /padellone/i },
];

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function familyFor(model: string): Family {
  const match = FAMILY_RULES.find((rule) => rule.test.test(model));
  if (match) {
    return {
      handle: match.handle,
      title: match.title,
      statement: match.statement,
      description:
        "Pre-owned examples in stock, with condition and set contents stated per watch.",
    };
  }

  const title = model.replace(/\s*\d+(?:[.,]\d+)?\s*(mm|mm\.)?$/i, "").trim() || model;
  return {
    handle: slugify(title) || "watches",
    title,
    statement: "Pre-owned references currently listed",
    description:
      "Pre-owned examples in stock, with condition and set contents stated per watch.",
  };
}

const MATERIALS = [
  "Oystersteel",
  "Everose",
  "White gold",
  "Yellow gold",
  "Rose gold",
  "Platinum",
  "Titanium",
  "Ceramic",
  "Stainless steel",
  "Steel",
];

export function caseFacts(text: string): { diameter: string; material: string } {
  const diameter = text.match(/\b(\d{2}(?:\.\d)?)\s?mm\b/i)?.[1] ?? "";
  const material = MATERIALS.find((entry) => new RegExp(`\\b${entry}\\b`, "i").test(text)) ?? "";
  return { diameter, material };
}

export function materialLabel(material: string): string {
  if (/oystersteel|stainless|steel/i.test(material)) return "Oystersteel";
  return material;
}