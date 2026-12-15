import { listProductsWithSort } from "@lib/data/products"
import { searchCatalog, type CatalogSearchHit } from "@lib/data/search"
import { getRegion } from "@lib/data/regions"
import { getProductPrice } from "@lib/util/get-product-price"
import ProductPreview from "@modules/products/components/product-preview"
import { Pagination } from "@modules/store/components/pagination"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"

const PRODUCT_LIMIT = 12

function productHref(hit: CatalogSearchHit): string {
  if (!hit.variant_id) return `/products/${hit.handle}`
  return `/products/${hit.handle}?v_id=${encodeURIComponent(hit.variant_id)}`
}

function priceAmount(product: HttpTypes.StoreProduct | undefined): number {
  if (!product) return Number.POSITIVE_INFINITY
  try {
    return getProductPrice({ product }).cheapestPrice?.calculated_price_number ?? Number.POSITIVE_INFINITY
  } catch {
    return Number.POSITIVE_INFINITY
  }
}

function EmptySearch({ search }: { search: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <svg
        className="w-14 h-14 text-gray-200 mb-5"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
        />
      </svg>
      <h2 className="text-2xl font-semibold tracking-[-0.02em] mb-2">
        Nu am găsit produse pentru „{search}”
      </h2>
      <p className="text-[#6E6E73] max-w-sm mb-8">
        Încercați alt cuvânt sau sunați-ne la 0730 076 606 și vă spunem dacă avem produsul.
      </p>
      <div className="flex flex-col sm:flex-row gap-4 w-full justify-center">
        <LocalizedClientLink href="/store" className="btn-pill">
          Vedeți toate produsele
        </LocalizedClientLink>
        <LocalizedClientLink href="/" className="btn-ghost">
          Pagina principală
        </LocalizedClientLink>
      </div>
    </div>
  )
}

async function SearchProductGrid({
  search,
  page,
  sortBy,
  countryCode,
  region,
}: {
  search: string
  page: number
  sortBy?: SortOptions
  countryCode: string
  region: HttpTypes.StoreRegion
}) {
  const result = await searchCatalog({
    q: search,
    limit: PRODUCT_LIMIT,
    offset: (page - 1) * PRODUCT_LIMIT,
    countryCode,
    scope: "page",
  })

  if (result.count === 0) {
    return <EmptySearch search={search} />
  }

  const productsById = new Map(result.products.map((product) => [product.id, product]))
  let hits = result.hits
  if (!result.fallback && (sortBy === "price_asc" || sortBy === "price_desc")) {
    hits = [...hits].sort((a, b) => {
      const diff = priceAmount(productsById.get(a.id)) - priceAmount(productsById.get(b.id))
      return sortBy === "price_asc" ? diff : -diff
    })
  }

  const totalPages = Math.ceil(result.count / PRODUCT_LIMIT)

  return (
    <>
      <ul
        className="grid grid-cols-2 w-full small:grid-cols-3 medium:grid-cols-4 gap-2.5 sm:gap-4"
        data-testid="products-list"
      >
        {hits.map((hit) => {
          const product = productsById.get(hit.id)
          return (
            <li key={hit.id}>
              {product ? (
                <ProductPreview
                  product={product}
                  region={region}
                  variantId={result.fallback ? null : hit.variant_id}
                  matchedOptions={result.fallback ? [] : hit.matched_options}
                />
              ) : (
                <LocalizedClientLink href={productHref(hit)} className="block h-full">
                  <article className="flex flex-col h-full bg-[#F5F5F7] rounded-[22px] p-3 sm:p-4 md:p-5">
                    <h3 className="text-[15px] sm:text-base font-semibold tracking-[-0.01em] text-[#1D1D1F] leading-snug break-words min-h-[2.6em]">
                      {hit.title}
                    </h3>
                    {hit.matched_options.length > 0 && (
                      <p className="text-[13px] text-[#6E6E73] truncate mt-1">
                        {hit.matched_options.join(" · ")}
                      </p>
                    )}
                  </article>
                </LocalizedClientLink>
              )}
            </li>
          )
        })}
      </ul>
      {totalPages > 1 && (
        <Pagination
          data-testid="product-pagination"
          page={page}
          totalPages={totalPages}
        />
      )}
    </>
  )
}

type PaginatedProductsParams = {
  limit: number
  collection_id?: string[]
  category_id?: string[]
  id?: string[]
  order?: string
  q?: string
}

export default async function PaginatedProducts({
  sortBy,
  page,
  collectionId,
  categoryId,
  categoryIds,
  productsIds,
  countryCode,
  search,
}: {
  sortBy?: SortOptions
  page: number
  collectionId?: string
  categoryId?: string
  categoryIds?: string[]
  productsIds?: string[]
  countryCode: string
  search?: string
}) {
  const queryParams: PaginatedProductsParams = {
    limit: 12,
  }

  if (collectionId) {
    queryParams["collection_id"] = [collectionId]
  }

  if (categoryIds && categoryIds.length > 0) {
    queryParams["category_id"] = categoryIds
  } else if (categoryId) {
    queryParams["category_id"] = [categoryId]
  }

  if (productsIds) {
    queryParams["id"] = productsIds
  }

  if (sortBy === "created_at") {
    queryParams["order"] = "created_at"
  }

  const region = await getRegion(countryCode)

  if (!region) {
    return null
  }

  if (search?.trim()) {
    return (
      <SearchProductGrid
        search={search.trim()}
        page={page}
        sortBy={sortBy}
        countryCode={countryCode}
        region={region}
      />
    )
  }

  let {
    response: { products, count },
  } = await listProductsWithSort({
    page,
    queryParams,
    sortBy,
    countryCode,
  })

  const totalPages = Math.ceil(count / PRODUCT_LIMIT)

  return (
    <>
      <ul
        className="grid grid-cols-2 w-full small:grid-cols-3 medium:grid-cols-4 gap-2.5 sm:gap-4"
        data-testid="products-list"
      >
        {products.map((p) => {
          return (
            <li key={p.id}>
              <ProductPreview product={p} region={region} />
            </li>
          )
        })}
      </ul>
      {totalPages > 1 && (
        <Pagination
          data-testid="product-pagination"
          page={page}
          totalPages={totalPages}
        />
      )}
    </>
  )
}
