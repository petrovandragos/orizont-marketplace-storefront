import { Suspense } from "react"
import { notFound } from "next/navigation"
import { HttpTypes } from "@medusajs/types"

import { CALCULATORS, CATEGORY_CALCULATOR } from "@lib/calculators/links"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { CALCULATOR_ART } from "@modules/calculators/components/icons"
import ProductCard from "@modules/products/components/product-card"
import FilterSidebar from "@modules/categories/components/filter-sidebar"
import SortAndCountBar from "@modules/categories/components/sort-and-count-bar"
import {
  colorFacetsForProducts,
  listProductColors,
  parseColorKeys,
  variantForSelectedColors,
} from "@lib/data/product-colors"
import { listAllProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { sortProducts } from "@lib/util/sort-products"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { getProductPrice } from "@lib/util/get-product-price"
import { getVariantQuantity } from "@modules/products/components/stock-badge"

// ── Types ─────────────────────────────────────────────────────────────────────

export type CategoryFilterParams = {
  sortBy?: string
  page?: string
  minPrice?: string
  maxPrice?: string
  brands?: string
  inStock?: string
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const ITEMS_PER_PAGE = 12

function resolveSort(raw?: string): SortOptions {
  if (raw === "price_asc" || raw === "price_desc" || raw === "created_at") return raw
  return "created_at"
}

// ── Template ──────────────────────────────────────────────────────────────────

type CategoryTemplateProps = {
  category: HttpTypes.StoreProductCategory
  sortBy?: string
  page?: string
  countryCode: string
  minPrice?: string
  maxPrice?: string
  brands?: string
  colors?: string
  inStock?: string
}

export default function CategoryTemplate(props: CategoryTemplateProps) {
  if (!props.category || !props.countryCode) notFound()

  return (
    <div className="content-container pt-6 pb-4 md:pt-8">
      <CategoryIntro category={props.category} />
      <Suspense fallback={<CategoryCatalogFallback />}>
        <CategoryCatalog {...props} />
      </Suspense>
    </div>
  )
}

function CategoryIntro({
  category,
}: {
  category: HttpTypes.StoreProductCategory
}) {
  const parents: HttpTypes.StoreProductCategory[] = []
  const collectParents = (cat: HttpTypes.StoreProductCategory) => {
    if (cat.parent_category) {
      collectParents(cat.parent_category)
      parents.push(cat.parent_category)
    }
  }
  collectParents(category)

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-5">
        <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-[#6E6E73]">
          <li>
            <LocalizedClientLink href="/" className="hover:text-[#1D1D1F] hover:underline transition-colors">
              Acasă
            </LocalizedClientLink>
          </li>

          {parents.map((parent) => (
            <li key={parent.id} className="flex items-center gap-x-1.5">
              <svg className="w-3.5 h-3.5 text-gray-300 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
              <LocalizedClientLink
                href={`/categories/${parent.handle}`}
                className="hover:text-[#1D1D1F] hover:underline transition-colors"
              >
                {parent.name}
              </LocalizedClientLink>
            </li>
          ))}

          <li className="flex items-center gap-x-1.5">
            <svg className="w-3.5 h-3.5 text-gray-300 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            <span className="font-medium text-[#1D1D1F]" aria-current="page">
              {category.name}
            </span>
          </li>
        </ol>
      </nav>

      <h1 className="display-2 mb-6">{category.name}</h1>

      {(category.category_children?.length ?? 0) > 0 && (
        <div className="flex flex-wrap gap-2 mb-8">
          {category.category_children!.map((child) => (
            <LocalizedClientLink
              key={child.id}
              href={`/categories/${child.handle}`}
              className="inline-flex items-center h-9 px-4 text-sm text-[#1D1D1F] rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] transition-colors"
            >
              {child.name}
            </LocalizedClientLink>
          ))}
        </div>
      )}

      {(() => {
        const slug = CATEGORY_CALCULATOR[category.handle ?? ""]
        const calc = CALCULATORS.find((c) => c.slug === slug)
        if (!calc) return null
        return (
          <LocalizedClientLink
            href={`/calculatoare/${calc.slug}`}
            className="mb-8 flex flex-col sm:flex-row sm:items-center gap-4 rounded-[22px] bg-[#FFF3E6] px-5 py-4 sm:px-6 hover:bg-[#FFEAD5] transition-colors"
          >
            <span className="hidden sm:block w-[72px] h-12 text-[#F27A1A] flex-none">{CALCULATOR_ART[calc.slug]}</span>
            <span className="flex-1">
              <span className="block text-[17px] font-semibold tracking-[-0.01em] text-[#1D1D1F]">Calculați necesarul: {calc.short.toLowerCase()}</span>
              <span className="block text-sm text-[#6E6E73] mt-0.5">{calc.text}</span>
            </span>
            <span className="btn-pill-sm self-start sm:self-auto">Deschideți calculatorul</span>
          </LocalizedClientLink>
        )
      })()}
    </>
  )
}

function CategoryCatalogFallback() {
  return (
    <div className="flex gap-x-8 xl:gap-x-10 items-start" aria-hidden="true">
      <div className="hidden lg:block w-60 flex-shrink-0 h-72 rounded-[22px] bg-[#F5F5F7] animate-pulse" />
      <div className="min-w-0 flex-1">
        <div className="h-10 mb-5 rounded-full bg-[#F5F5F7] animate-pulse" />
        <ul className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <li key={index} className="aspect-[3/4] rounded-[22px] bg-[#F5F5F7] animate-pulse" />
          ))}
        </ul>
      </div>
    </div>
  )
}

async function CategoryCatalog({
  category,
  sortBy,
  page,
  countryCode,
  minPrice,
  maxPrice,
  brands,
  colors,
  inStock,
}: CategoryTemplateProps) {
  const [allProducts, region, colorEntries] = await Promise.all([
    listAllProducts({
      countryCode,
      queryParams: {
        category_id: [category.id],
        fields:
          "*variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder,+metadata",
      },
    }).catch(() => [] as HttpTypes.StoreProduct[]),
    getRegion(countryCode),
    listProductColors(),
  ])

  if (!region) notFound()

  // ── Sort ────────────────────────────────────────────────────────────────────
  const sort = resolveSort(sortBy)
  // "popularity" alias maps to "created_at" in sortProducts
  const effectiveSort: SortOptions =
    sortBy === "popularity" ? "created_at" : sort

  const sorted = sortProducts(allProducts, effectiveSort)

  // price-sort must be done manually since sortProducts only handles created_at / price variants
  const priceSort = sortBy === "price_asc" || sortBy === "price_desc" ? sortBy : null

  const afterPriceSort = priceSort
    ? [...sorted].sort((a, b) => {
        const ap = getProductPrice({ product: a }).cheapestPrice?.calculated_price_number ?? 0
        const bp = getProductPrice({ product: b }).cheapestPrice?.calculated_price_number ?? 0
        return priceSort === "price_asc" ? ap - bp : bp - ap
      })
    : sorted

  // ── Filter ──────────────────────────────────────────────────────────────────
  const minPriceNum = minPrice ? parseFloat(minPrice) : null
  const maxPriceNum = maxPrice ? parseFloat(maxPrice) : null
  const activeBrands = brands ? brands.split(",").filter(Boolean) : []
  const activeColors = parseColorKeys(colors)
  const inStockOnly = inStock === "1"
  const colorsByProduct = new Map<string, typeof colorEntries>()
  for (const entry of colorEntries) {
    const list = colorsByProduct.get(entry.product_id) ?? []
    list.push(entry)
    colorsByProduct.set(entry.product_id, list)
  }

  const filtered = afterPriceSort.filter((product) => {
    // Price filter
    const price =
      getProductPrice({ product }).cheapestPrice?.calculated_price_number ?? null
    if (minPriceNum !== null && (price === null || price < minPriceNum)) return false
    if (maxPriceNum !== null && (price === null || price > maxPriceNum)) return false

    // Brand filter
    if (activeBrands.length > 0) {
      const brand = product.metadata?.brand as string | undefined
      if (!brand || !activeBrands.includes(brand)) return false
    }

    if (activeColors.length > 0) {
      const productColors = colorsByProduct.get(product.id) ?? []
      if (!productColors.some((entry) => activeColors.includes(entry.key))) return false
    }

    // In-stock filter
    if (inStockOnly) {
      const firstVariant = product.variants?.[0] as
        | (HttpTypes.StoreProductVariant & { inventory_quantity?: number })
        | undefined
      if (getVariantQuantity(firstVariant) === 0) return false
    }

    return true
  })

  // ── Paginate ────────────────────────────────────────────────────────────────
  const currentPage = Math.max(1, page ? parseInt(page) : 1)
  const totalCount = filtered.length
  const totalPages = Math.max(1, Math.ceil(totalCount / ITEMS_PER_PAGE))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const offset = (safeCurrentPage - 1) * ITEMS_PER_PAGE
  const pageProducts = filtered.slice(offset, offset + ITEMS_PER_PAGE)

  // ── Brand counts (from all products, not filtered) ──────────────────────────
  const brandCounts: Record<string, number> = {}
  for (const p of allProducts) {
    const b = p.metadata?.brand as string | undefined
    if (b) brandCounts[b] = (brandCounts[b] ?? 0) + 1
  }
  const availableBrands = Object.keys(brandCounts).sort()

  const productsForColorFacets = afterPriceSort.filter((product) => {
    const price =
      getProductPrice({ product }).cheapestPrice?.calculated_price_number ?? null
    if (minPriceNum !== null && (price === null || price < minPriceNum)) return false
    if (maxPriceNum !== null && (price === null || price > maxPriceNum)) return false
    if (activeBrands.length > 0) {
      const brand = product.metadata?.brand as string | undefined
      if (!brand || !activeBrands.includes(brand)) return false
    }
    if (inStockOnly) {
      const firstVariant = product.variants?.[0] as
        | (HttpTypes.StoreProductVariant & { inventory_quantity?: number })
        | undefined
      if (getVariantQuantity(firstVariant) === 0) return false
    }
    return true
  })
  const colorFacets = colorFacetsForProducts(
    colorEntries,
    productsForColorFacets.map((product) => product.id),
    activeColors
  )

  const hasActiveFilters =
    !!minPrice || !!maxPrice || !!brands || activeColors.length > 0 || inStock === "1"

  return (
      <div className="flex gap-x-8 xl:gap-x-10 items-start">

        {/* Desktop filter sidebar */}
        <aside className="hidden lg:block w-60 flex-shrink-0 sticky top-[var(--header-height,120px)]">
          <div className="bg-[#F5F5F7] rounded-[22px] p-5">
            <FilterSidebar
              availableBrands={availableBrands}
              brandCounts={brandCounts}
              colorFacets={colorFacets}
            />
          </div>
        </aside>

        {/* Content */}
        <div className="min-w-0 flex-1">

          {/* Sort & count bar (includes mobile filter trigger) */}
          <div className="mb-5">
            <SortAndCountBar
              count={totalCount}
              currentSort={sortBy ?? "created_at"}
              filterProps={{ availableBrands, brandCounts, colorFacets }}
              hasActiveFilters={hasActiveFilters}
            />
          </div>

          {/* Product grid */}
          {pageProducts.length > 0 ? (
            <ul className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
              {pageProducts.map((product) => (
                <li key={product.id}>
                  <ProductCard
                    product={product}
                    region={region}
                    variantId={variantForSelectedColors(
                      colorsByProduct.get(product.id) ?? [],
                      activeColors
                    )}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center gap-y-3">
              <svg className="w-12 h-12 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                  d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-[#1D1D1F] font-medium">Niciun produs găsit</p>
              <p className="text-sm text-[#6E6E73]">Încercați să modificați filtrele aplicate.</p>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <Pagination
              currentPage={safeCurrentPage}
              totalPages={totalPages}
              sortBy={sortBy}
              minPrice={minPrice}
              maxPrice={maxPrice}
              brands={brands}
              colors={colors}
              inStock={inStock}
            />
          )}
        </div>
      </div>
  )
}

// ── Pagination component ───────────────────────────────────────────────────────

function Pagination({
  currentPage,
  totalPages,
  sortBy,
  minPrice,
  maxPrice,
  brands,
  colors,
  inStock,
}: {
  currentPage: number
  totalPages: number
  sortBy?: string
  minPrice?: string
  maxPrice?: string
  brands?: string
  colors?: string
  inStock?: string
}) {
  const buildHref = (p: number) => {
    const params = new URLSearchParams()
    if (sortBy) params.set("sortBy", sortBy)
    if (minPrice) params.set("minPrice", minPrice)
    if (maxPrice) params.set("maxPrice", maxPrice)
    if (brands) params.set("brands", brands)
    if (colors) params.set("colors", colors)
    if (inStock) params.set("inStock", inStock)
    params.set("page", String(p))
    return `?${params.toString()}`
  }

  // Show at most 5 page numbers around current
  const pages: (number | "…")[] = []
  for (let i = 1; i <= totalPages; i++) {
    if (
      i === 1 ||
      i === totalPages ||
      (i >= currentPage - 1 && i <= currentPage + 1)
    ) {
      pages.push(i)
    } else if (pages[pages.length - 1] !== "…") {
      pages.push("…")
    }
  }

  return (
    <nav
      aria-label="Paginare"
      className="flex justify-center items-center gap-x-1 mt-10"
    >
      {/* Prev */}
      {currentPage > 1 ? (
        <LocalizedClientLink
          href={buildHref(currentPage - 1)}
          className="h-9 w-9 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:border-[#F27A1A] hover:text-[#1D1D1F] hover:underline transition-colors"
          aria-label="Pagina anterioară"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </LocalizedClientLink>
      ) : (
        <span className="h-9 w-9 flex items-center justify-center rounded-full text-gray-300 cursor-not-allowed" aria-hidden="true">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </span>
      )}

      {/* Page numbers */}
      {pages.map((p, i) =>
        p === "…" ? (
          <span key={`ellipsis-${i}`} className="h-9 w-9 flex items-center justify-center text-gray-400 text-sm">
            …
          </span>
        ) : (
          <LocalizedClientLink
            key={p}
            href={buildHref(p)}
            aria-current={p === currentPage ? "page" : undefined}
            className={`h-9 w-9 flex items-center justify-center rounded-full text-sm font-medium transition-colors ${
              p === currentPage
                ? "bg-[#1D1D1F] text-white"
                : "bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E8E8ED]"
            }`}
          >
            {p}
          </LocalizedClientLink>
        )
      )}

      {/* Next */}
      {currentPage < totalPages ? (
        <LocalizedClientLink
          href={buildHref(currentPage + 1)}
          className="h-9 w-9 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:border-[#F27A1A] hover:text-[#1D1D1F] hover:underline transition-colors"
          aria-label="Pagina următoare"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </LocalizedClientLink>
      ) : (
        <span className="h-9 w-9 flex items-center justify-center rounded-full text-gray-300 cursor-not-allowed" aria-hidden="true">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </span>
      )}
    </nav>
  )
}
