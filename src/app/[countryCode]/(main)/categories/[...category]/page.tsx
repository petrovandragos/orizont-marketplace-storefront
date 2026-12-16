import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCategoryByHandle, listCategories } from "@lib/data/categories"
import { listRegions } from "@lib/data/regions"
import { StoreRegion } from "@medusajs/types"
import CategoryTemplate from "@modules/categories/templates"
import { toMetaDescription } from "@lib/util/meta-description"

type Props = {
  params: Promise<{ category: string[]; countryCode: string }>
  searchParams: Promise<{
    sortBy?: string
    page?: string
    minPrice?: string
    maxPrice?: string
    brands?: string
    colors?: string
    inStock?: string
  }>
}

export async function generateStaticParams() {
  try {
  const product_categories = await listCategories()

  if (!product_categories) {
    return []
  }

  const countryCodes = await listRegions().then((regions: StoreRegion[]) =>
    regions?.map((r) => r.countries?.map((c) => c.iso_2)).flat()
  )

  const categoryHandles = product_categories.map(
    (category: any) => category.handle
  )

  const staticParams = countryCodes
    ?.map((countryCode: string | undefined) =>
      categoryHandles.map((handle: any) => ({
        countryCode,
        category: [handle],
      }))
    )
    .flat()

  return staticParams ?? []
  } catch (error) {
    console.error(
      `Failed to generate static paths for category pages: ${
        error instanceof Error ? error.message : "Unknown error"
      }.`
    )
    return []
  }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  try {
    const productCategory = await getCategoryByHandle(params.category)

    const title = productCategory.name

    // Descrierile categoriilor sunt goale ("") în Medusa, deci folosim
    // textul de rezervă și când descrierea e un șir gol.
    const description = toMetaDescription(
      productCategory.description,
      `${title} la Orizont Sighetu Marmației: materiale de construcții la prețuri de depozit, cu livrare. Comandă online sau cere ofertă.`
    )

    return {
      // " | Orizont" se adaugă automat din layout
      title,
      description,
      alternates: {
        canonical: `/categories/${params.category.join("/")}`,
      },
    }
  } catch (error) {
    notFound()
  }
}

export default async function CategoryPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy, page, minPrice, maxPrice, brands, colors, inStock } = searchParams

  const productCategory = await getCategoryByHandle(params.category)

  if (!productCategory) {
    notFound()
  }

  return (
    <CategoryTemplate
      category={productCategory}
      sortBy={sortBy}
      page={page}
      countryCode={params.countryCode}
      minPrice={minPrice}
      maxPrice={maxPrice}
      brands={brands}
      colors={colors}
      inStock={inStock}
    />
  )
}
