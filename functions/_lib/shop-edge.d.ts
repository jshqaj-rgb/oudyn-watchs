export class ShopEdgeError extends Error {
  status: number;
  code: string;
}

export function createOrder(env: Record<string, unknown>, input: unknown, idempotencyKey?: string): Promise<Record<string, unknown>>;
export function getOrder(env: Record<string, unknown>, orderNo: string): Promise<Record<string, unknown>>;
export function getPaymentMethods(env: Record<string, unknown>): Promise<Record<string, unknown>>;
export function createPaymentSession(env: Record<string, unknown>, orderNo: string, provider?: string): Promise<Record<string, unknown>>;
