"use client";

export type ShopCreatedOrder = {
  id: string;
  orderNo: string;
  totalAmount: number;
  totalAmountUsd: number;
  amountCny?: number;
  createdAt: string;
  paymentProvider?: string | null;
};

export type ShopOrderItem = {
  name: string;
  sku?: string;
  price: number;
  priceUsd: number;
  quantity: number;
  specText?: string;
  coverImage?: string;
  licenseKey?: string;
};

export type ShopOrderStatus = {
  orderNo: string;
  totalAmount: number;
  totalAmountUsd: number;
  payAmountCny?: string | number;
  currency?: string;
  paymentStatus: "unpaid" | "paid" | "refunded" | "closed" | string;
  paymentProvider: string | null;
  deliveryStatus?: string | null;
  customerName?: string;
  customerPhone?: string;
  items: ShopOrderItem[];
  createdAt: string | null;
  paidAt?: string | null;
  deliveredAt?: string | null;
  successPath?: string;
};

export type ShopPaymentMethods = {
  providers: { provider: string; label: string; enabled?: boolean }[];
  currency: string;
  displayCurrency: string;
};

export type ShopPaymentSession = {
  provider: string;
  checkoutUrl: string;
  sessionId: string;
  amountUsd: number | string;
  amountCny?: number | string;
  currency: string;
  expiresAt: string;
};

export type ShopCaptureResult = {
  orderNo: string;
  paymentStatus: string;
  paymentProvider: string | null;
  message?: string;
};

export class ShopSdkError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 0, code = "") {
    super(message);
    this.name = "ShopSdkError";
    this.status = status;
    this.code = code;
  }
}

type Envelope<T> = {
  success?: boolean;
  data?: T;
  error?: { code?: string; message?: string };
};

const TIMEOUT_MS = 20_000;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/shop${path}`, {
      ...init,
      headers: { accept: "application/json", ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ShopSdkError("The shop service could not be reached. Please retry.", 0, "NETWORK_ERROR");
  }

  const text = await response.text();
  let payload: Envelope<T> | null = null;
  try {
    payload = text ? (JSON.parse(text) as Envelope<T>) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ShopSdkError(
      payload?.error?.message || `The shop service returned ${response.status}.`,
      response.status,
      payload?.error?.code ?? "",
    );
  }

  return (payload?.data ?? payload) as T;
}

type CreateOrderInput = {
  lines: { productId: string; quantity: number }[];
  customer: { name: string; phone: string; email?: string; address?: string; remark?: string };
  idempotencyKey?: string;
};

type ShopClient = {
  orders: {
    create(input: CreateOrderInput): Promise<ShopCreatedOrder>;
    get(orderNo: string, email?: string): Promise<ShopOrderStatus>;
    capture(orderNo: string, paypalOrderId: string): Promise<ShopCaptureResult>;
  };
  payments: {
    methods(): Promise<ShopPaymentMethods>;
    pay(orderNo: string, provider?: string): Promise<ShopPaymentSession>;
  };
};

const client: ShopClient = {
  orders: {
    create(input) {
      return request<ShopCreatedOrder>("/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(input.idempotencyKey ? { "idempotency-key": input.idempotencyKey } : {}),
        },
        body: JSON.stringify(input),
      });
    },
    get(orderNo, email) {
      const query = email ? `?email=${encodeURIComponent(email)}` : "";
      return request<ShopOrderStatus>(`/orders/${encodeURIComponent(orderNo)}${query}`);
    },
    capture(orderNo, paypalOrderId) {
      return request<ShopCaptureResult>(`/orders/${encodeURIComponent(orderNo)}/capture`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ paypalOrderId }),
      });
    },
  },
  payments: {
    methods() {
      return request<ShopPaymentMethods>("/payments/methods");
    },
    pay(orderNo, provider = "paypal") {
      return request<ShopPaymentSession>(`/orders/${encodeURIComponent(orderNo)}/pay`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider }),
      });
    },
  },
};

let ready: Promise<ShopClient> | null = null;

/**
 * Kept async for call sites. The client is same-origin: the site key lives in
 * the Pages function, never in the browser.
 */
export function getShop(): Promise<ShopClient> {
  ready ??= Promise.resolve(client);
  return ready;
}

export const SHOP_API_BASE = "/api/shop";