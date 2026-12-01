import type {
  CollectionHandle,
  ContactRequest,
  ContactResponse,
  Product,
  ProductFacets,
  ProductListResponse,
  SpecGroup,
} from "@oudyn/contracts";
import { getShop, SHOP_API_BASE, type ShopProduct } from "./shop";

const CLIENT_API = "/api/catalog";
const CACHE_KEY = "oudyn.catalog.v1";
const VERSION_KEY = "oudyn.catalog.version";
const CACHE_MS = 5 * 60_000;

type Cached = { version: string; at: number; items: Product[] };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function number(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function englishCondition(value: string): string {
  const raw = value.toLowerCase();
  if (/new|unworn|new old stock/.test(raw)) return "Like new";
  if (/excellent|mint|very good/.test(raw)) return "Excellent";
  if (/good/.test(raw)) return "Very good";
  return value || "Pre-owned";
}

function englishSet(value: string): string {
  const raw = value.toLowerCase();
  if (/full|complete|全套/.test(raw)) return "Full set";
  if (/box|papers|盒|卡/.test(raw)) return "Box & papers";
  if (/watch only|单表/.test(raw)) return "Watch only";
  return value || "Watch only";
}

function groupsFromSpecs(specs: Record<string, string>): SpecGroup[] {
  const groups: SpecGroup[] = [];
  const add = (title: string, items: string[]) => {
    const clean = items.map(text).filter(Boolean);
    if (clean.length) groups.push({ title, items: clean });
  };
  add("REFERENCE", [specs.brand, specs.model, specs.reference ? `Reference ${specs.reference}` : ""]);
  add("CASE", [specs.caseSize ? `Case ${specs.caseSize}` : "", specs.material]);
  add("MOVEMENT", [specs.movement]);
  add("DIAL", [specs.dial]);
  add("BRACELET", [specs.bracelet]);
  add("CONDITION & SET", [englishCondition(specs.condition ?? ""), specs.year ? `Year ${specs.year}` : "", englishSet(specs.accessories ?? ""), specs.warranty]);
  const known = new Set(["brand", "model", "reference", "caseSize", "material", "movement", "dial", "bracelet", "condition", "year", "accessories", "warranty"]);
  add("DETAILS", Object.entries(specs).filter(([key]) => !known.has(key)).map(([key, value]) => `${key}: ${value}`));
  return groups;
}

function toProduct(item: ShopProduct): Product {
  const specs = item.specs ?? {};
  const reference = text(specs.reference) || item.sku || item.id;
  const caseSize = text(specs.caseSize);
  const movement = text(specs.movement);
  const automatic = /automatic|自动/i.test(movement);
  const images = [item.coverImage, ...(item.images ?? [])].filter((value): value is string => Boolean(value));
  const price = number(item.priceUsd) ?? number(item.price) ?? 0;
  return {
    id: item.id,
    slug: item.slug || item.id,
    ref: reference,
    name: item.name,
    subtitle: text(specs.model),
    price,
    priceCny: number(item.price) ?? undefined,
    snapshot: item.snapshot,
    stock: item.stock ?? 0,
    currency: "USD",
    edition: null,
    editionLabel: "",
    collection: "classic" as CollectionHandle,
    collectionLabel: "Pre-owned",
    category: item.category === "accessories" ? "accessories" : "watches",
    tags: ["PRE-OWNED", automatic ? "AUTOMATIC" : "MECHANICAL"],
    specLabel: [caseSize.toUpperCase(), automatic ? "AUTOMATIC" : ""].filter(Boolean).join(" ") || "PRE-OWNED",
    condition: englishCondition(text(specs.condition)),
    year: number(specs.year) ?? 0,
    setLabel: englishSet(text(specs.accessories)),
    shortDescription: item.description.slice(0, 180),
    description: item.description ? [item.description] : [],
    specs: groupsFromSpecs(specs),
    views: [],
    images: images.length ? images : ["/images/placeholder-watch.svg"],
    addOns: [],
    included: [],
    isNew: false,
    soldOut: !item.available || item.status === "off_sale" || (item.stock ?? 0) <= 0,
    releasedAt: item.updatedAt ?? "",
  };
}

function facetsFor(items: Product[]): ProductFacets {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const tag of item.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return {
    collections: [{ handle: "classic", title: "Pre-owned", count: items.length }],
    tags: [...counts.entries()].map(([value, count]) => ({ value, count })),
  };
}

function readCache(): Cached | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Cached;
    return Array.isArray(parsed.items) ? parsed : null;
  } catch {
    return null;
  }
}

function writeCache(value: Cached) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(value));
    localStorage.setItem(VERSION_KEY, value.version);
  } catch {
    /* private mode */
  }
}

async function catalogVersion(): Promise<string> {
  const key = process.env.NEXT_PUBLIC_SHOP_EDGE_SITE_KEY;
  if (!key) return "";
  try {
    const response = await fetch(`${SHOP_API_BASE}/v1/catalog/version`, {
      headers: { "x-site-key": key },
    });
    if (!response.ok) return "";
    const payload = (await response.json()) as { data?: { version?: string }; version?: string };
    return payload.data?.version ?? payload.version ?? "";
  } catch {
    return "";
  }
}

let memory: Cached | null = null;

async function allProducts(): Promise<Product[]> {
  const version = await catalogVersion();
  const cached = memory ?? readCache();
  if (cached && Date.now() - cached.at < CACHE_MS && (!version || cached.version === version)) {
    return cached.items;
  }
  const shop = await getShop();
  const listed = await shop.products.list({ limit: 100 });
  const items = listed.items.map(toProduct);
  memory = { version, at: Date.now(), items };
  writeCache(memory);
  return items;
}

export async function clientProducts(params: URLSearchParams): Promise<ProductListResponse> {
  const items = await allProducts();
  const collection = params.get("collection") ?? "";
  const category = params.get("category") ?? "";
  const tag = (params.get("tag") ?? "").toUpperCase();
  const search = (params.get("search") ?? params.get("q") ?? "").toLowerCase();
  const sort = params.get("sort") ?? "featured";
  const limit = Math.min(100, Math.max(1, Number(params.get("limit") ?? 12) || 12));
  const offset = Math.max(0, Number(params.get("cursor") ?? 0) || 0);

  let filtered = items.filter((item) => {
    if (category && item.category !== category) return false;
    if (collection && item.collection !== collection) return false;
    if (tag && !item.tags.includes(tag)) return false;
    if (search) {
      const haystack = `${item.name} ${item.ref} ${item.subtitle} ${item.specLabel}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  filtered = [...filtered].sort((a, b) => {
    if (sort === "price-asc") return a.price - b.price;
    if (sort === "price-desc") return b.price - a.price;
    if (sort === "newest") return (b.year ?? 0) - (a.year ?? 0);
    return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
  });

  const page = filtered.slice(offset, offset + limit);
  return {
    items: page,
    total: filtered.length,
    nextCursor: offset + limit < filtered.length ? String(offset + limit) : null,
    facets: facetsFor(filtered),
  };
}

export async function clientContact(payload: ContactRequest): Promise<ContactResponse> {
  const response = await fetch(`${CLIENT_API}/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as ContactResponse & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "The message could not be sent.");
  return data;
}
