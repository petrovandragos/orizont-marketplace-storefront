import { sdk } from "@lib/config"
import { HttpTypes } from "@medusajs/types"
import { listProducts, listProductsWithSort } from "./products"

export type CatalogSearchHit = {
  id: string
  title: string
  handle: string
  thumbnail: string | null
  variant_id: string | null
  matched_options: string[]
}

export type CatalogSearchResult = {
  hits: CatalogSearchHit[]
  count: number
  products: HttpTypes.StoreProduct[]
  fallback: boolean
}

const HYDRATE_FIELDS =
  "*variants.calculated_price,+variants.inventory_quantity,+metadata,+tags,*categories"

function isHit(value: unknown): value is CatalogSearchHit {
  if (!value || typeof value !== "object") return false
  const hit = value as Partial<CatalogSearchHit>
  return (
    typeof hit.id === "string" &&
    typeof hit.title === "string" &&
    typeof hit.handle === "string"
  )
}

function normalizeHit(hit: CatalogSearchHit): CatalogSearchHit {
  return {
    id: hit.id,
    title: hit.title,
    handle: hit.handle,
    thumbnail: hit.thumbnail ?? null,
    variant_id: typeof hit.variant_id === "string" ? hit.variant_id : null,
    matched_options: Array.isArray(hit.matched_options)
      ? hit.matched_options.filter((value): value is string => typeof value === "string")
      : [],
  }
}

function hitsFromProducts(products: HttpTypes.StoreProduct[]): CatalogSearchHit[] {
  return products.flatMap((product) => {
    if (!product.id || !product.handle || !product.title) return []
    return [
      {
        id: product.id,
        title: product.title,
        handle: product.handle,
        thumbnail: product.thumbnail ?? null,
        variant_id: null,
        matched_options: [],
      },
    ]
  })
}

async function hydrateProducts(
  hits: CatalogSearchHit[],
  countryCode: string
): Promise<HttpTypes.StoreProduct[]> {
  if (!hits.length) return []

  const { response } = await listProducts({
    countryCode,
    queryParams: {
      id: hits.map((hit) => hit.id),
      limit: hits.length,
      fields: HYDRATE_FIELDS,
    },
  })
  const byId = new Map(response.products.map((product) => [product.id, product]))
  return hits.flatMap((hit) => {
    const product = byId.get(hit.id)
    return product ? [product] : []
  })
}

async function legacySearch({
  q,
  limit,
  offset,
  countryCode,
  scope,
}: {
  q: string
  limit: number
  offset: number
  countryCode: string
  scope: "suggest" | "page"
}): Promise<CatalogSearchResult> {
  if (scope === "suggest") {
    const { response } = await listProducts({
      countryCode,
      queryParams: { q, limit },
    })
    return {
      hits: hitsFromProducts(response.products),
      count: response.count,
      products: response.products,
      fallback: true,
    }
  }

  const page = Math.floor(offset / limit) + 1
  const { response } = await listProductsWithSort({
    page,
    queryParams: {
      q,
      limit,
    } as HttpTypes.FindParams & HttpTypes.StoreProductParams,
    countryCode,
  })
  return {
    hits: hitsFromProducts(response.products),
    count: response.count,
    products: response.products,
    fallback: true,
  }
}

/**
 * Calls GET /store/search. If that route is missing or errors (storefront
 * deployed before the backend, or the reverse), the previous `q` product
 * search is used and variant preselection is left unset.
 */
export async function searchCatalog({
  q,
  limit,
  offset = 0,
  countryCode,
  scope,
}: {
  q: string
  limit: number
  offset?: number
  countryCode: string
  scope: "suggest" | "page"
}): Promise<CatalogSearchResult> {
  const query = q.trim()
  if (query.length < 2) {
    return { hits: [], count: 0, products: [], fallback: false }
  }

  try {
    const response = await sdk.client.fetch<{ hits?: unknown; count?: unknown }>(
      "/store/search",
      {
        method: "GET",
        query: { q: query, limit, offset },
        cache: "no-store",
      }
    )

    if (!response || !Array.isArray(response.hits) || !response.hits.every(isHit)) {
      throw new Error("Unexpected /store/search response")
    }

    const hits = response.hits.map(normalizeHit)
    const count = typeof response.count === "number" ? response.count : hits.length
    let products: HttpTypes.StoreProduct[] = []
    try {
      products = await hydrateProducts(hits, countryCode)
    } catch (error) {
      console.error("Search hit hydration failed", error)
    }
    return { hits, count, products, fallback: false }
  } catch (error) {
    console.error("GET /store/search failed, using product q search", error)
    return legacySearch({ q: query, limit, offset, countryCode, scope })
  }
}
