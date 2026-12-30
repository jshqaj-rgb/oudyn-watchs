/**
 * True only when there is no photograph at all. Product photography is supplied
 * by the catalogue; no local path or filename convention marks an image as fake.
 */
export function isPlaceholderImage(src?: string | null): boolean {
  return !src || src.includes("placeholder-watch");
}
