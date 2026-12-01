import cors from "cors";
import express, { type Request, type Response } from "express";
import { readFile, writeFile } from "node:fs/promises";
import { loadEnvFile } from "node:process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  ArchiveItem,
  Collection,
  ContactRequest,
  OrderLineInput,
  OrderRequest,
  Product,
} from "../../../packages/contracts/index.ts";
import {
  configureCatalog,
  findProduct,
  getInventory,
  getPublishedProducts,
} from "@oudyn/catalog";

const here = dirname(fileURLToPath(import.meta.url));
try {
  loadEnvFile(join(here, "..", "..", "..", ".env.local"));
} catch {
  // The file is optional in production and CI.
}
configureCatalog({
  siteKey: process.env.SHOP_EDGE_SITE_KEY,
  siteOrigin: process.env.SHOP_EDGE_SITE_ORIGIN,
  apiUrl: process.env.SHOP_EDGE_API_BASE,
});

const dataDir = join(here, "..", "data");
const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST ?? "127.0.0.1";

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(join(dataDir, file), "utf8")) as T;
}

const collections = await readJson<Collection[]>("collections.json");

const app = express();
app.disable("x-powered-by");
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
  }),
);
app.use(express.json({ limit: "16kb" }));

function unavailable(res: Response, error: unknown) {
  console.error("[catalog]", error instanceof Error ? error.message : error);
  res.status(502).json({ error: "The catalog service is unavailable." });
}

function listProducts(
  products: Product[],
  url: URL,
): { items: Product[]; total: number; nextCursor: string | null } {
  const collection = url.searchParams.get("collection");
  const category = url.searchParams.get("category");
  const tag = url.searchParams.get("tag");
  const search = url.searchParams.get("search")?.trim().toLowerCase();
  const sort = url.searchParams.get("sort") ?? "featured";
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 24) || 24, 1), 48);
  const cursor = Math.max(Number(url.searchParams.get("cursor") ?? 0) || 0, 0);

  let items = products.filter((product) => !product.soldOut);
  if (collection) items = items.filter((product) => product.collection === collection);
  if (category && category !== "all") {
    items = items.filter((product) => product.category === category);
  }
  if (tag) {
    const wanted = tag.split(",").map((value) => value.trim().toUpperCase());
    items = items.filter((product) => wanted.every((value) => product.tags.includes(value)));
  }
  if (search) {
    items = items.filter((product) =>
      [
        product.name,
        product.ref,
        product.shortDescription,
        product.specLabel,
        product.collectionLabel,
        product.condition,
        ...product.tags,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search),
    );
  }

  items = [...items].sort((a, b) => {
    if (sort === "price-asc") return a.price - b.price;
    if (sort === "price-desc") return b.price - a.price;
    if (sort === "newest") return b.releasedAt.localeCompare(a.releasedAt);
    return Number(b.featured ?? false) - Number(a.featured ?? false) || a.price - b.price;
  });

  const total = items.length;
  const page = items.slice(cursor, cursor + limit);
  return { items: page, total, nextCursor: cursor + limit < total ? String(cursor + limit) : null };
}

function facets(products: Product[]) {
  const tags = new Map<string, number>();
  products
    .filter((product) => !product.soldOut)
    .forEach((product) => {
      product.tags.forEach((tag) => tags.set(tag, (tags.get(tag) ?? 0) + 1));
    });

  return {
    collections: collections.map((collection) => ({
      handle: collection.handle,
      title: collection.title,
      count: products.filter(
        (product) => product.collection === collection.handle && !product.soldOut,
      ).length,
    })),
    tags: Array.from(tags.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => a.value.localeCompare(b.value)),
  };
}

app.get("/api/health", async (_req: Request, res: Response) => {
  try {
    const [inventory, published] = await Promise.all([getInventory(), getPublishedProducts()]);
    res.json({
      status: "ok",
      products: published.length,
      archive: inventory.filter((product) => product.soldOut).length,
      source: "shop-edge",
    });
  } catch (error) {
    unavailable(res, error);
  }
});

app.get("/api/zven-products", async (_req: Request, res: Response) => {
  try {
    const items = (await getInventory()).map((product) => ({
      id: product.id,
      name: product.name,
      price: product.price,
      stock: product.stock,
      image: product.sourceImage ?? product.images[0] ?? "",
    }));
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
    res.json(items);
  } catch (error) {
    unavailable(res, error);
  }
});

app.post("/api/contact", async (req: Request, res: Response) => {
  const body = req.body as Partial<ContactRequest>;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim() : "General enquiry";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const reference = typeof body.reference === "string" ? body.reference.trim() : "";

  if (!name || name.length > 120) {
    res.status(400).json({ error: "Enter your name." });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  if (message.length < 10 || message.length > 4000) {
    res.status(400).json({ error: "Write a message between 10 and 4000 characters." });
    return;
  }

  const file = join(dataDir, "contacts.json");
  let messages: unknown[] = [];
  try {
    messages = JSON.parse(await readFile(file, "utf8"));
  } catch {
    messages = [];
  }
  const id = `MSG-${Date.now().toString(36).toUpperCase()}`;
  messages.push({ id, createdAt: new Date().toISOString(), name, email, subject, reference, message });
  await writeFile(file, `${JSON.stringify(messages, null, 2)}\n`);
  res.status(201).json({ ok: true, messageId: id });
});

app.get("/api/products", async (req: Request, res: Response) => {
  try {
    const products = await getPublishedProducts();
    const url = new URL(req.originalUrl, "http://localhost");
    res.set("Cache-Control", "no-store");
    res.json({ ...listProducts(products, url), facets: facets(products) });
  } catch (error) {
    unavailable(res, error);
  }
});

app.get("/api/products/:slug", async (req: Request, res: Response) => {
  try {
    const product = await findProduct(String(req.params.slug));
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    res.set("Cache-Control", "no-store");
    res.json(product);
  } catch (error) {
    unavailable(res, error);
  }
});

app.get("/api/collections", async (_req: Request, res: Response) => {
  try {
    const products = await getPublishedProducts();
    res.set("Cache-Control", "no-store");
    res.json(
      collections.map((collection) => ({
        ...collection,
        count: products.filter((product) => product.collection === collection.handle).length,
      })),
    );
  } catch (error) {
    unavailable(res, error);
  }
});

app.get("/api/collections/:handle", async (req: Request, res: Response) => {
  const collection = collections.find((item) => item.handle === req.params.handle);
  if (!collection) {
    res.status(404).json({ error: "Collection not found" });
    return;
  }
  try {
    const products = await getPublishedProducts();
    const items = products.filter((product) => product.collection === collection.handle);
    res.set("Cache-Control", "no-store");
    res.json({ ...collection, count: items.length, items });
  } catch (error) {
    unavailable(res, error);
  }
});

app.get("/api/archive", async (_req: Request, res: Response) => {
  try {
    const items = (await getInventory())
      .filter((product) => product.soldOut)
      .map(
        (product): ArchiveItem => ({
          ...product,
          archiveLabel: "SOLD OUT",
          archiveYear: product.year > 0 ? String(product.year) : product.releasedAt.slice(0, 4),
        }),
      );
    res.set("Cache-Control", "no-store");
    res.json(items);
  } catch (error) {
    unavailable(res, error);
  }
});

app.post("/api/newsletter", async (req: Request, res: Response) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }

  const file = join(dataDir, "newsletter.json");
  let subscribers: { email: string; createdAt: string }[] = [];
  try {
    subscribers = JSON.parse(await readFile(file, "utf8"));
  } catch {
    subscribers = [];
  }

  if (!subscribers.some((entry) => entry.email === email)) {
    subscribers.push({ email, createdAt: new Date().toISOString() });
    await writeFile(file, `${JSON.stringify(subscribers, null, 2)}\n`);
  }

  res.status(201).json({ ok: true });
});

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Not found" });
});

app.use((error: Error, _req: Request, res: Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: "Something went wrong." });
});

app.listen(port, host, () => {
  console.log(`OUDYN catalog API listening on http://${host}:${port}`);
});
