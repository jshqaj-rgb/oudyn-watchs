export function formatPrice(amount: number): string {
  return `USD ${(Number(amount) || 0).toLocaleString("en-US")}`;
}
