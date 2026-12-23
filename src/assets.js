// The portable build provides data URLs instead of fetching files from disk.
export function asset(path) {
  return globalThis.silkRushFiles?.[path] ?? (import.meta.env?.BASE_URL ?? '/') + path
}
