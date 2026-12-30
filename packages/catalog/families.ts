/**
 * Catalogue taxonomy derived from the product data itself.
 * Nothing here lists individual products: the brand, the model name, the case
 * size and the case fact are read from the name and description the backend
 * returns. A brand that stops appearing in the feed simply stops being listed.
 */

export type Family = {
  handle: string;
  title: string;
  statement: string;
  description: string;
};

const CHINESE_BRANDS: Array<{ pattern: RegExp; name: string }> = [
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

/** Backend names carry the case size after an underscore: "DolceVita_37 mm". */
const SIZE_SUFFIX = /[_\s]+(\d{1,2}(?:[.,]\d)?)\s*mm$/i;

function cleanBrand(value: string): string {
  return value
    .replace(/[®™]/g, "")
    .replace(/\s+/g, " ")
    .replace(/[,;:-]+$/, "")
    .trim();
}

/**
 * The backend description opens with brand and model before the reference:
 * "Longines DolceVita - (Ref. L55126710) ...". The brand is whatever stands in
 * front of the model words; nothing is guessed beyond that boundary.
 */
function brandFromDescription(description: string, model: string): string {
  const head = description.split(/\s+-\s+\(Ref\.?/i)[0]?.trim() ?? "";
  if (!head) return "";
  const firstWord = model.split(/\s+/).find((word) => /[a-z]/i.test(word)) ?? "";
  if (!firstWord) return "";
  const at = head.toLowerCase().indexOf(firstWord.toLowerCase());
  if (at <= 0) return "";
  return cleanBrand(head.slice(0, at));
}

function chineseBrand(raw: string): { brand: string; rest: string } | null {
  for (const brand of CHINESE_BRANDS) {
    if (brand.pattern.test(raw)) {
      return { brand: brand.name, rest: raw.replace(brand.pattern, "").trim() };
    }
  }
  return null;
}

/** Splits a backend name into brand, model and the case size stated in it. */
export function splitProductName(
  raw: string,
  description = "",
): { brand: string; model: string; name: string; size: string } {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) {
    return { brand: "", model: "Untitled reference", name: "Untitled reference", size: "" };
  }

  const sizeMatch = name.match(SIZE_SUFFIX);
  const size = sizeMatch?.[1]?.replace(",", ".") ?? "";
  const withoutSize = sizeMatch ? name.slice(0, sizeMatch.index).trim() : name;

  const chinese = chineseBrand(withoutSize);
  if (chinese) {
    const model = chinese.rest.replace(SIZE_SUFFIX, "").trim() || withoutSize;
    return { brand: chinese.brand, model, name: `${chinese.brand} ${model}`.trim(), size };
  }

  const fromDescription = brandFromDescription(description, withoutSize);
  const brand = fromDescription || "";
  const model = withoutSize;
  return {
    brand,
    model,
    name: [brand, model].filter(Boolean).join(" ").trim(),
    size,
  };
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Collections are brand shelves. The backend states the brand inside the
 * description; when it does not, the reference is filed under "Other".
 */
export function collectionForBrand(brand: string): Family {
  const title = cleanBrand(brand);
  return {
    handle: title ? slugify(title) : "other-references",
    title: title || "Other references",
    statement: title ? `${title} references` : "References without a stated brand",
    description: title
      ? `Pre-owned ${title} examples in stock, with condition, set contents and case size stated per watch.`
      : "Pre-owned examples whose brand is not stated by the catalogue.",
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