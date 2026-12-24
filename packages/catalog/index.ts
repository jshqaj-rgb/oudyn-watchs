import type {
  Collection,
  CollectionHandle,
  CollectionWithCount,
  Product,
  ProductAddOn,
  SpecGroup,
} from "../contracts/index.ts";
import {
  caseFacts,
  familyFor,
  materialLabel,
  splitProductName,
} from "./families";

const DEFAULT_GATEWAY = "https://edge.aaaaaaaa.bid/v1/products";
const DEFAULT_SITE_ORIGIN = "https://www.oudyn.com";
const DEFAULT_ASSET_BASE = "https://emd.aaaaaaaa.bid";

type SourceEntry = {
  id?: unknown;
  data?: Record<string, unknown>;
};

export type CatalogConfig = {
  /** Shop Edge site key (sk_live_...). Required; there is no direct EmDash fallback. */
  siteKey?: string;
  /** The origin presented to the gateway for allow-list checks. */
  siteOrigin?: string;
  /** Optional gateway base override, e.g. a staging gateway. */
  apiUrl?: string;
};

const nodeEnv: Record<string, string | undefined> =
  typeof process !== "undefined" ? process.env : {};
let config: CatalogConfig = {
  siteKey: nodeEnv.SHOP_EDGE_SITE_KEY,
  siteOrigin: nodeEnv.SHOP_EDGE_SITE_ORIGIN,
  apiUrl: nodeEnv.SHOP_EDGE_API_BASE,
};
let cache: { at: number; items: Product[] } | null = null;
const CACHE_MS = 60_000;

export function configureCatalog(next: CatalogConfig) {
  const defined = Object.fromEntries(
    Object.entries(next).filter(([, value]) => value !== undefined),
  ) as CatalogConfig;
  config = { ...config, ...defined };
  cache = null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function number(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function bool(value: unknown): boolean {
  return value === true || value === "true" || value === 1;
}


function scrubClaim(value: string): string {
  return value
    .replace(/假一赔十[，,。]?/g, "")
    .replace(/官方保修至[^，,。;；]*/g, "")
    .replace(/支持第三方检测[，,。]?/g, "Third-party inspection can be arranged. ")
    .replace(/支持到店验货[，,。]?/g, "Viewing by appointment. ")
    .replace(/[，,]\s*$/g, "")
    .trim();
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => scrubClaim(text(item))).filter(Boolean);
}

function stripHtml(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function paragraphs(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap((item) => paragraphs(item));
  const raw = text(value);
  if (!raw) return [];
  return stripHtml(raw)
    .split(/\n{2,}/)
    .map((item) => scrubClaim(item))
    .filter(Boolean);
}

function imageUrl(value: unknown): string {
  let url = text(value);
  if (!url) return "";
  if (url.startsWith("//")) url = `https:${url}`;
  else if (url.startsWith("http://")) url = url.replace(/^http:\/\//, "https://");
  if (url.startsWith("/")) {
    url = `${DEFAULT_ASSET_BASE.replace(/\/$/, "")}${url}`;
  }
  return url;
}

function imageList(data: Record<string, unknown>): string[] {
  const raw = data.images ?? data.gallery ?? data.photos;
  const list: string[] = [];
  if (Array.isArray(raw)) {
    raw.forEach((item) => {
      if (typeof item === "string") list.push(imageUrl(item));
      else if (item && typeof item === "object") {
        const record = item as Record<string, unknown>;
        list.push(imageUrl(record.url ?? record.src ?? record.image));
      }
    });
  }
  const cover = imageUrl(data.cover_image ?? data.coverImage ?? data.image ?? data.cover);
  return Array.from(new Set([cover, ...list].filter(Boolean)));
}

function specRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const valueText = text(raw) || (typeof raw === "number" ? String(raw) : "");
    if (valueText) out[key.trim().toLowerCase()] = valueText;
  }
  return out;
}

function groupsFromRecord(record: Record<string, string>): SpecGroup[] {
  const groups: SpecGroup[] = [];
  const add = (title: string, items: Array<string | undefined>) => {
    const clean = items.map((item) => scrubClaim(text(item))).filter(Boolean);
    if (clean.length) groups.push({ title, items: clean });
  };
  const reference = [record.brand, record.model].filter(Boolean).join(" ");
  add("REFERENCE", [reference || record.brand, record.reference ? `Reference ${record.reference}` : ""]);
  add("CASE", [record.casesize ? `Case ${record.casesize}` : "", record.material]);
  add("MOVEMENT", [record.movement]);
  add("DIAL", [record.dial]);
  add("BRACELET", [record.bracelet]);
  add("CONDITION & SET", [
    englishCondition(record.condition),
    record.year ? `Year ${record.year}` : "",
    record.accessories ? `Set ${englishSet(record.accessories)}` : "",
    record.warranty,
  ]);
  const known = new Set(["brand","model","reference","casesize","material","movement","dial","bracelet","condition","year","accessories","warranty"]);
  add("DETAILS", Object.entries(record).filter(([key]) => !known.has(key)).map(([key, val]) => `${key}: ${val}`));
  return groups;
}

function specGroups(value: unknown): SpecGroup[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const record = item as Record<string, unknown>;
        const title = text(record.title ?? record.name ?? record.label);
        const items = strings(record.items ?? record.values ?? record.value);
        return title && items.length ? { title, items } : null;
      })
      .filter((item): item is SpecGroup => Boolean(item));
  }
  if (typeof value === "object") {
    return groupsFromRecord(specRecord(value));
  }
  return [];
}

function addOns(value: unknown): ProductAddOn[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const id = text(record.id ?? record.sku);
      const label = text(record.label ?? record.name);
      const delta = number(record.price_delta ?? record.price ?? record.delta) ?? 0;
      return id && label ? { id, label, priceDelta: delta } : null;
    })
    .filter((item): item is ProductAddOn => Boolean(item));
}


function englishCondition(value?: string): string {
  const v = (value ?? "").trim();
  if (/99|全新|unworn/i.test(v)) return "Like new";
  if (/98|极好|excellent/i.test(v)) return "Excellent";
  if (/95|很好|very good/i.test(v)) return "Very good";
  if (/9成|良好|good/i.test(v)) return "Good";
  return v;
}

function englishSet(value?: string): string {
  const v = (value ?? "").trim();
  if (/全套|full set/i.test(v)) return "Full set";
  if (/盒证|box.*paper/i.test(v)) return "Box & papers";
  if (/单表|watch only/i.test(v)) return "Watch only";
  return v;
}

function localWatchImages(id: string, data: Record<string, unknown>, record: Record<string, string>): string[] {
  const model = `${record.model ?? ""} ${record.reference ?? ""} ${text(data.name)}`.toLowerCase();
  const pool = /daytona/.test(model)
    ? ["rolex-dark", "rolex-wrist", "rolex-box", "rolex-white"]
    : /(submariner|sea-dweller|deepsea)/.test(model)
      ? ["rolex-white", "rolex-wrist", "rolex-dark", "rolex-box"]
      : /(gmt|explorer|air-king|milgauss|yacht-master)/.test(model)
        ? ["rolex-wrist", "rolex-dark", "rolex-white", "rolex-box"]
        : ["rolex-box", "rolex-white", "rolex-wrist", "rolex-dark"];
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  const shift = hash % pool.length;
  return [`/images/rolex/${pool[shift]}.jpg`];
}

function toProduct(entry: SourceEntry): Product | null {
  const data = entry.data ?? {};
  const id = text(entry.id ?? data.id);
  if (!id) return null;

  const category = /accessor|配件|表带/i.test(text(data.category)) ? "accessories" : "watches";
  const rawName = text(data.name) || text(data.title) || "Untitled reference";
  const { brand, model, name } = splitProductName(rawName);
  const price = number(data.price_usd) ?? number(data.price) ?? 0;
  const priceCny = number(data.price_cny) ?? number(data.price) ?? undefined;
  const stock = Math.max(number(data.stock) ?? 0, 0);
  const record = specRecord(data.specs ?? data.specifications ?? data.attributes);
  const rawText = [text(data.description), text(data.long_description)].filter(Boolean).join(" ");
  const facts = caseFacts(`${rawText} ${record.casesize ?? ""} ${record.material ?? ""}`);
  const diameter = text(record.casesize).replace(/\s?mm$/i, "") || facts.diameter;
  const material = materialLabel(record.material || facts.material);
  const sourceImages = imageList(data);
  // Images come from the catalog backend. Local photographs are the fallback only.
  const images = sourceImages.length ? sourceImages : localWatchImages(id, data, record);
  const ref = text(data.reference ?? data.ref) || record.reference || text(data.sku) || id.toUpperCase();
  const condition = englishCondition(text(data.condition) || record.condition || "") || "Pre-owned";
  const setLabel =
    englishSet(text(data.set_label ?? data.set) || record.accessories || "") ||
    "Set confirmed on request";
  const year = number(data.year) ?? number(record.year) ?? 0;
  const family = familyFor(model);
  const specs = specGroups(data.specs ?? data.specifications ?? data.attributes);
  const derivedSpecs: SpecGroup[] = [];
  const reference = [brand, model].filter(Boolean).join(" ");
  if (reference || ref) {
    derivedSpecs.push({
      title: "REFERENCE",
      items: [reference, `Reference ${ref}`].filter(Boolean),
    });
  }
  const caseItems = [
    diameter ? `Diameter ${diameter} mm` : "",
    material,
  ].filter(Boolean);
  if (caseItems.length) derivedSpecs.push({ title: "CASE", items: caseItems });
  derivedSpecs.push({
    title: "CONDITION & SET",
    items: [condition, year > 0 ? `Year ${year}` : "", setLabel].filter(Boolean),
  });
  const includedRaw = data.included ?? data.whats_included ?? data.set_contents;
  const included = strings(includedRaw);
  const rawTags = strings(data.tags).map((tag) => tag.toUpperCase());
  const tags = Array.from(
    new Set(
      [
        "PRE-OWNED",
        brand ? brand.toUpperCase() : "",
        ...(model ? model.split(/\s+/).filter((word) => /[A-Za-z]/.test(word)).map((word) => word.replace(/[^A-Za-z0-9-]/g, "").toUpperCase()) : []),
        material ? material.toUpperCase() : "",
        ...rawTags,
      ].filter(Boolean),
    ),
  );
  const specLabel =
    text(data.spec_label ?? data.spec) ||
    [diameter ? `${diameter} MM` : "", material ? material.toUpperCase() : ""].filter(Boolean).join(" · ") ||
    "PRE-OWNED";
  const shortDescription =
    text(data.short_description) ||
    `Pre-owned ${[brand, model].filter(Boolean).join(" ")}, reference ${ref}. Listed by OUDYN WATCHS in Hong Kong.`;
  const description = [
    `${[brand, model].filter(Boolean).join(" ")} (ref. ${ref}). ${condition}, sourced by OUDYN WATCHS in Hong Kong.`,
    "Condition, set contents and any known faults are stated before payment; ask for current photographs. OUDYN is an independent reseller and is not affiliated with any watch manufacturer.",
  ];

  return {
    id,
    slug: text(data.slug) || id,
    ref,
    name,
    brand,
    subtitle: category === "accessories" ? "Accessory" : "",
    price,
    priceCny,
    snapshot: text(data.snapshot) || undefined,
    stock,
    currency: "USD",
    edition: null,
    editionLabel: stock > 0 ? `${stock} in stock` : "Sold out",
    collection: family.handle,
    collectionLabel: family.title,
    category,
    tags,
    specLabel,
    condition,
    year,
    setLabel,
    shortDescription,
    description,
    specs: specs.length ? [...derivedSpecs, ...specs] : derivedSpecs,
    views: [],
    images,
    sourceImage: sourceImages[0],
    addOns: addOns(data.add_ons ?? data.addons),
    included,
    isNew: bool(data.is_new),
    featured: bool(data.featured),
    soldOut: stock <= 0,
    releasedAt: (() => {
      const updated = text(data.updated_at ?? data.published_at ?? data.created_at);
      return updated || new Date(0).toISOString();
    })(),
  };
}
type GatewayProduct = {
  id?: unknown;
  slug?: unknown;
  sku?: unknown;
  name?: unknown;
  category?: unknown;
  price?: unknown;
  priceUsd?: unknown;
  snapshot?: unknown;
  stock?: unknown;
  description?: unknown;
  specs?: unknown;
  images?: unknown;
  coverImage?: unknown;
  merchantId?: unknown;
};

/** 网关精简商品 → catalog 原有的 SourceEntry 形状，复用既有映射逻辑 */
function fromGateway(item: GatewayProduct): SourceEntry {
  const specs =
    item.specs && typeof item.specs === "object" && !Array.isArray(item.specs)
      ? (item.specs as Record<string, unknown>)
      : {};
  return {
    id: text(item.id),
    data: {
      ...specs,
      name: item.name,
      slug: item.slug,
      sku: item.sku,
      category: item.category,
      price: item.price,
      price_usd: item.priceUsd,
      price_cny: item.price,
      snapshot: item.snapshot,
      stock: item.stock,
      description: item.description,
      specs,
      images: Array.isArray(item.images) ? item.images : [],
      cover_image: item.coverImage,
    },
  };
}

/** The client caches gateway items in the browser; both sides map them the same way. */
export function productFromGatewayItem(item: GatewayProduct): Product | null {
  return toProduct(fromGateway(item));
}

function gatewayProductsUrl(): URL {
  const url = new URL(config.apiUrl ?? DEFAULT_GATEWAY);
  const path = url.pathname.replace(/\/+$/, "");
  if (!path.endsWith("/v1/products")) {
    url.pathname = `${path}/v1/products`;
  }
  return url;
}

async function fetchFromGateway(page: number): Promise<SourceEntry[]> {
  const url = gatewayProductsUrl();
  url.searchParams.set("limit", "100");
  url.searchParams.set("page", String(page));
  const staticBuild = typeof process !== "undefined" && process.env.STATIC_EXPORT === "1";
  if (staticBuild) url.searchParams.set("__build", process.env.BUILD_ID ?? "static");

  const response = await fetch(url, {
    headers: {
      "X-Site-Key": config.siteKey as string,
      "X-Site-Origin": config.siteOrigin ?? DEFAULT_SITE_ORIGIN,
      Accept: "application/json",
    },
    cache: staticBuild ? "force-cache" : "no-store",
  });

  if (!response.ok) {
    throw new Error(`Shop edge returned ${response.status} for products page ${page}.`);
  }

  const payload = (await response.json()) as {
    data?: { items?: GatewayProduct[] };
  };
  const items = Array.isArray(payload.data?.items) ? payload.data?.items : [];
  return items.map(fromGateway);
}

async function fetchPage(page: number): Promise<SourceEntry[]> {
  if (!config.siteKey) {
    throw new Error(
      "SHOP_EDGE_SITE_KEY is not configured. Product data is served only through the Shop Edge gateway.",
    );
  }
  return fetchFromGateway(page);
}

export async function getInventory(): Promise<Product[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.items;

  const entries: SourceEntry[] = [];
  for (let page = 1; page <= 10; page += 1) {
    const batch = await fetchPage(page);
    entries.push(...batch);
    if (batch.length < 100) break;
  }

  const items = entries
    .map(toProduct)
    .filter((product): product is Product => Boolean(product))
    .sort((a, b) => b.releasedAt.localeCompare(a.releasedAt));

  cache = { at: Date.now(), items };
  return items;
}

export async function getPublishedProducts(): Promise<Product[]> {
  return (await getInventory()).filter((product) => !product.soldOut);
}

export async function findProduct(slug: string): Promise<Product | null> {
  return (await getInventory()).find((product) => product.slug === slug) ?? null;
}

export function clearCatalogCache() {
  cache = null;
}


/**
 * Families are derived from the live catalogue, so an empty or retired family
 * simply stops appearing instead of being hard-coded in the storefront.
 */
export function familiesFrom(products: Product[]): CollectionWithCount[] {
  const buckets = new Map<string, { family: Collection; products: Product[] }>();

  for (const product of products) {
    if (product.soldOut) continue;
    const family = familyFor(product.collectionLabel || product.name);
    const bucket = buckets.get(product.collection) ?? {
      family: {
        handle: product.collection,
        title: product.collectionLabel || family.title,
        statement: family.statement,
        description: family.description,
        previewSlug: product.slug,
        previewView: "front",
      },
      products: [],
    };
    bucket.products.push(product);
    if (!bucket.family.previewSlug) bucket.family.previewSlug = product.slug;
    buckets.set(product.collection, bucket);
  }

  return [...buckets.values()]
    .map(({ family, products: members }) => ({
      ...family,
      count: members.length,
    }))
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
}

export const collectionCatalog: Collection[] = [];


export function listProducts(products: Product[], url: URL) {
  const collection = url.searchParams.get("collection");
  const category = url.searchParams.get("category");
  const tag = url.searchParams.get("tag");
  const search = url.searchParams.get("search")?.trim().toLowerCase();
  const sort = url.searchParams.get("sort") ?? "featured";
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 24) || 24, 1), 100);
  const cursor = Math.max(Number(url.searchParams.get("cursor") ?? 0) || 0, 0);

  let items = products.filter((product) => !product.soldOut);
  if (collection) items = items.filter((product) => product.collection === collection);
  if (category && category !== "all") items = items.filter((product) => product.category === category);
  if (tag) {
    const wanted = tag.split(",").map((value) => value.trim().toUpperCase());
    items = items.filter((product) => wanted.every((value) => product.tags.includes(value)));
  }
  if (search) {
    items = items.filter((product) =>
      [product.name, product.ref, product.shortDescription, product.specLabel, product.collectionLabel, product.condition, ...product.tags]
        .filter(Boolean).join(" ").toLowerCase().includes(search),
    );
  }
  items = [...items].sort((a, b) => {
    if (sort === "price-asc") return a.price - b.price;
    if (sort === "price-desc") return b.price - a.price;
    if (sort === "newest") return b.releasedAt.localeCompare(a.releasedAt);
    return Number(b.featured ?? false) - Number(a.featured ?? false) || a.price - b.price;
  });
  const total = items.length;
  return {
    items: items.slice(cursor, cursor + limit),
    total,
    nextCursor: cursor + limit < total ? String(cursor + limit) : null,
  };
}

export function facetsFor(products: Product[]) {
  const tags = new Map<string, number>();
  products.filter((product) => !product.soldOut).forEach((product) => {
    product.tags.forEach((tag) => tags.set(tag, (tags.get(tag) ?? 0) + 1));
  });
  return {
    collections: familiesFrom(products).map((collection) => ({
      handle: collection.handle,
      title: collection.title,
      count: collection.count,
    })),
    tags: Array.from(tags.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
  };
}

export function collectionsWithCount(products: Product[]) {
  return familiesFrom(products);
}
