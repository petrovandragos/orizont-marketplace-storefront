import { NextRequest, NextResponse } from "next/server"
import { searchCatalog } from "@lib/data/search"
import { getProductPrice } from "@lib/util/get-product-price"
import { getPricingUnit } from "@lib/util/format-price"

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const q = searchParams.get("q")?.trim() ?? ""
  const countryCode = searchParams.get("countryCode") ?? "ro"

  if (q.length < 2) {
    return NextResponse.json({ hits: [] })
  }

  try {
    const result = await searchCatalog({
      q,
      limit: 5,
      offset: 0,
      countryCode,
      scope: "suggest",
    })

    const productsById = new Map(result.products.map((product) => [product.id, product]))

    const hits = result.hits.map((hit) => {
      const product = productsById.get(hit.id)
      let priceAmount: number | null = null
      if (product) {
        try {
          priceAmount = getProductPrice({ product }).cheapestPrice?.calculated_price_number ?? null
        } catch {
          priceAmount = null
        }
      }

      return {
        ...hit,
        price_amount: priceAmount,
        price_unit: product ? getPricingUnit(product.metadata) : null,
        category_name: product?.categories?.[0]?.name ?? null,
      }
    })

    return NextResponse.json({ hits })
  } catch {
    return NextResponse.json({ hits: [] })
  }
}
