// Spec URLs are shareable. Keep authentication out of them, and never include
// an invalid URL in diagnostics. TileJSON may have a private query at runtime.
export function parseEndpoint(value, { allowQuery = false } = {}) {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value) || /[\s\\#]/.test(value)) return null;
  if (!allowQuery && value.includes("?")) return null;
  try {
    const url = new URL(value);
    return url.username || url.password ? null : url;
  } catch {
    return null;
  }
}
