import { sdk } from "@lib/config"
import { catalogCache } from "./public-cache"

export type CatalogColorEntry = {
  product_id: string
  key: string
  label: string
  variant_id: string
}

function isEntry(value: unknown): value is CatalogColorEntry {
  if (!value || typeof value !== "object") return false
  const entry = value as Partial<CatalogColorEntry>
  return (
    typeof entry.product_id === "string" &&
    typeof entry.key === "string" &&
    typeof entry.label === "string" &&
    typeof entry.variant_id === "string"
  )
}

/**
 * Colors for published products in this store. Empty when the route is not
 * deployed yet, so the rest of the catalog still renders.
 */
export async function listProductColors(): Promise<CatalogColorEntry[]> {
  try {
    const response = await sdk.client.fetch<{ entries?: unknown }>("/store/product-colors", {
      method: "GET",
      next: catalogCache(["product-colors"]),
    })
    if (!response || !Array.isArray(response.entries)) return []
    return response.entries.filter(isEntry)
  } catch (error) {
    console.error("GET /store/product-colors failed", error)
    return []
  }
}

export function parseColorKeys(raw?: string): string[] {
  if (!raw) return []
  const seen = new Set<string>()
  const keys: string[] = []
  for (const part of raw.split(",")) {
    const key = part.trim()
    if (!key || seen.has(key)) continue
    seen.add(key)
    keys.push(key)
  }
  return keys
}

export function variantForSelectedColors(
  entries: CatalogColorEntry[],
  selected: string[]
): string | null {
  for (const key of selected) {
    const match = entries.find((entry) => entry.key === key)
    if (match) return match.variant_id
  }
  return null
}

export type ColorFacet = {
  key: string
  label: string
  count: number
}

export function colorFacetsForProducts(
  entries: CatalogColorEntry[],
  productIds: string[],
  selected: string[]
): ColorFacet[] {
  const allowed = new Set(productIds)
  const facets = new Map<string, { label: string; count: number }>()
  for (const entry of entries) {
    if (!allowed.has(entry.product_id)) continue
    const current = facets.get(entry.key)
    if (!current) {
      facets.set(entry.key, { label: entry.label, count: 1 })
      continue
    }
    current.count += 1
    const candidateHasDiacritic = /[^\u0000-\u007f]/.test(entry.label)
    const currentHasDiacritic = /[^\u0000-\u007f]/.test(current.label)
    if (candidateHasDiacritic && !currentHasDiacritic) current.label = entry.label
  }
  for (const key of selected) {
    if (!facets.has(key)) facets.set(key, { label: key, count: 0 })
  }
  return Array.from(facets.entries())
    .map(([key, value]) => ({ key, label: value.label, count: value.count }))
    .sort((a, b) => a.label.localeCompare(b.label, "ro"))
}
