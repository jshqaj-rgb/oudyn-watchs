import type {
  ContactRequest,
  ContactResponse,
  Product,
  ProductFacets,
  ProductListResponse,
} from "@oudyn/contracts";
import { facetsFor } from "@oudyn/catalog";

const CLIENT_API = "/api/catalog";
const CACHE_KEY = "oudyn.catalog.v2";
const VERSION_KEY = "oudyn.catalog.version";
const CACHE_MS = 5 * 60_000;

type Cached = { version: string; at: number; items: Product[] };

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
  try {
    const response = await fetch("/api/shop/catalog-version");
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
  const response = await fetch(`${CLIENT_API}/products?limit=100`);
  if (!response.ok) throw new Error("The catalogue is unavailable.");
  const listed = (await response.json()) as { items: Product[] };
  const items = listed.items;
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
    if (item.soldOut) return false;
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
    if (sort === "newest") return b.releasedAt.localeCompare(a.releasedAt);
    return (
      Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || a.price - b.price
    );
  });

  const page = filtered.slice(offset, offset + limit);
  return {
    items: page,
    total: filtered.length,
    nextCursor: offset + limit < filtered.length ? String(offset + limit) : null,
    facets: facetsFor(items),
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
