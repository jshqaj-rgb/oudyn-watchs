type Env = {
  SHOP_EDGE_SITE_KEY?: string;
  NEXT_PUBLIC_SHOP_EDGE_SITE_KEY?: string;
  SHOP_EDGE_API_BASE?: string;
};

type Context = {
  request: Request;
  env: Env;
  params: Record<string, string | string[]>;
};

const DEFAULT_GATEWAY = "https://edge.aaaaaaaa.bid";
const TIMEOUT_MS = 15_000;
const ORDER_NO = /^[A-Za-z0-9_-]{1,64}$/;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function failure(status: number, code: string, message: string): Response {
  return json({ success: false, error: { code, message } }, status);
}

/**
 * The browser only calls this same-origin route. The site key stays in the
 * Pages environment and is attached here, never in the client bundle.
 *
 * Allowed upstream routes (everything else is 404):
 *   GET  /v1/payments/methods
 *   GET  /v1/catalog/version
 *   POST /v1/orders
 *   GET  /v1/orders/:orderNo
 *   POST /v1/orders/:orderNo/pay
 *   POST /v1/orders/:orderNo/capture
 */
function resolve(route: string[], method: string): string | null {
  const [first, second, third] = route;
  if (method === "GET" && route.length === 2 && first === "payments" && second === "methods") {
    return "/v1/payments/methods";
  }
  if (method === "GET" && route.length === 1 && first === "catalog-version") {
    return "/v1/catalog/version";
  }
  if (first !== "orders") return null;
  if (method === "POST" && route.length === 1) return "/v1/orders";
  if (method === "GET" && route.length === 2 && ORDER_NO.test(second ?? "")) {
    return `/v1/orders/${second}`;
  }
  if (method === "POST" && route.length === 3 && ORDER_NO.test(second ?? "")) {
    if (third === "pay") return `/v1/orders/${second}/pay`;
    if (third === "capture") return `/v1/orders/${second}/capture`;
  }
  return null;
}

export async function onRequest(context: Context): Promise<Response> {
  const siteKey =
    context.env.SHOP_EDGE_SITE_KEY || context.env.NEXT_PUBLIC_SHOP_EDGE_SITE_KEY || "";
  if (!siteKey) return failure(503, "SHOP_EDGE_NOT_CONFIGURED", "The shop is not configured.");

  const url = new URL(context.request.url);
  const segments = Array.isArray(context.params.path)
    ? context.params.path
    : String(context.params.path ?? "")
        .split("?")[0]
        .split("/")
        .filter(Boolean);
  const upstreamPath = resolve(segments, context.request.method);
  if (!upstreamPath) return failure(404, "NOT_FOUND", "Unknown shop route.");

  const upstream = new URL(`${context.env.SHOP_EDGE_API_BASE || DEFAULT_GATEWAY}${upstreamPath}`);
  const email = url.searchParams.get("email");
  if (email) upstream.searchParams.set("email", email);

  const headers = new Headers({ "x-site-key": siteKey, accept: "application/json" });
  const body = ["POST", "PUT", "PATCH"].includes(context.request.method)
    ? await context.request.text()
    : undefined;
  if (body !== undefined) headers.set("content-type", "application/json");
  const idempotencyKey = context.request.headers.get("idempotency-key");
  if (idempotencyKey) headers.set("idempotency-key", idempotencyKey);

  let response: Response;
  try {
    response = await fetch(upstream, {
      method: context.request.method,
      headers,
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return failure(502, "NETWORK_ERROR", "The shop service is unavailable. Please retry.");
  }

  const text = await response.text();
  return new Response(text, {
    status: response.status,
    headers: {
      "content-type": response.headers.get("content-type") || "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}