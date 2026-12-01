"use client";

export type ShopProduct = {
  id: string;
  slug: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  priceUsd: number;
  stock: number;
  status: "on_sale" | "off_sale";
  available: boolean;
  description: string;
  specs: Record<string, string>;
  coverImage?: string;
  images: string[];
  updatedAt: string;
  snapshot?: string;
};

export type ShopProductList = {
  items: ShopProduct[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type ShopCreatedOrder = {
  id: string;
  orderNo: string;
  totalAmount: number;
  totalAmountUsd: number;
  createdAt: string;
};

export type ShopOrderStatus = {
  orderNo: string;
  paymentStatus: string;
  paymentProvider: string | null;
  totalAmount: number;
  totalAmountUsd: number;
  currency: string;
  currencyUsd?: string;
  createdAt: string | null;
  items: { name: string; quantity: number; price: number; priceUsd: number; specText: string }[];
};

export type ShopPaymentMethods = {
  providers: { provider: string; label: string }[];
  currency: string;
  displayCurrency: string;
};

export type ShopPaymentSession = {
  provider: string;
  checkoutUrl: string;
  sessionId: string;
  amountUsd: number;
  currency: string;
  expiresAt: string;
};

type ShopClient = {
  products: {
    list(query?: { page?: number; limit?: number; category?: string; search?: string; sort?: string }): Promise<ShopProductList>;
    get(idOrSlug: string): Promise<ShopProduct>;
  };
  orders: {
    create(input: {
      lines: { productId: string; quantity: number; spec?: string; snapshot?: string }[];
      customer: { name: string; phone: string; email?: string; address?: string; remark?: string };
      idempotencyKey?: string;
    }): Promise<ShopCreatedOrder>;
    get(orderNo: string): Promise<ShopOrderStatus>;
  };
  payments: {
    methods(): Promise<ShopPaymentMethods>;
    pay(orderNo: string, provider?: string): Promise<ShopPaymentSession>;
  };
};

export class ShopSdkError extends Error {
  status = 0;
  code = "SDK_ERROR";

  constructor(message: string, status = 0, code = "SDK_ERROR") {
    super(message);
    this.name = "ShopSdkError";
    this.status = status;
    this.code = code;
  }
}

declare global {
  interface Window {
    EmDashShop?: {
      create(config: { siteKey: string; apiBase?: string; timeoutMs?: number }): ShopClient;
    };
  }
}

export const SHOP_API_BASE =
  process.env.NEXT_PUBLIC_SHOP_EDGE_API_BASE || "https://edge.aaaaaaaa.bid";

function publicKey(): string {
  return process.env.NEXT_PUBLIC_SHOP_EDGE_SITE_KEY || "";
}

let clientPromise: Promise<ShopClient> | null = null;

function loadScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new ShopSdkError("Shop SDK is browser-only."));
  if (window.EmDashShop) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>("script[data-oudyn-shop-sdk]");
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new ShopSdkError("Shop SDK could not be loaded.")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = `${SHOP_API_BASE}/sdk/v1/shop-sdk.js`;
    script.async = true;
    script.dataset.oudynShopSdk = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new ShopSdkError("Shop SDK could not be loaded."));
    document.head.appendChild(script);
  });
}

export async function getShop(): Promise<ShopClient> {
  const siteKey = publicKey();
  if (!siteKey) {
    throw new ShopSdkError("SHOP_EDGE_SITE_KEY is not configured.", 0, "MISSING_SITE_KEY");
  }
  if (!clientPromise) {
    clientPromise = loadScript().then(() => {
      if (!window.EmDashShop) throw new ShopSdkError("Shop SDK did not initialise.");
      return window.EmDashShop.create({ siteKey, apiBase: SHOP_API_BASE });
    });
  }
  return clientPromise;
}

async function rawOrderCall(orderNo: string, action: "notify" | "confirm"): Promise<void> {
  const siteKey = publicKey();
  if (!siteKey) throw new ShopSdkError("SHOP_EDGE_SITE_KEY is not configured.", 0, "MISSING_SITE_KEY");
  const response = await fetch(
    `${SHOP_API_BASE}/v1/orders/${encodeURIComponent(orderNo)}/${action}`,
    {
      method: "POST",
      headers: { "x-site-key": siteKey, "content-type": "application/json" },
      body: "{}",
    },
  );
  const body = (await response.json().catch(() => null)) as
    | { success?: boolean; error?: { code?: string; message?: string } }
    | null;
  if (!response.ok || body?.success === false) {
    throw new ShopSdkError(
      body?.error?.message || `Order ${action} failed (HTTP ${response.status}).`,
      response.status,
      body?.error?.code || `HTTP_${response.status}`,
    );
  }
}

export function notifyOrder(orderNo: string): Promise<void> {
  return rawOrderCall(orderNo, "notify");
}

export function confirmOrder(orderNo: string): Promise<void> {
  return rawOrderCall(orderNo, "confirm");
}
