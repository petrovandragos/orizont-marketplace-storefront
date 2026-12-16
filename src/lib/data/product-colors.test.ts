import assert from "node:assert/strict"
import { colorFacetsForProducts, type CatalogColorEntry } from "./product-colors"

const entries: CatalogColorEntry[] = [
  { product_id: "prod_grund", key: "gri", label: "Gri", variant_id: "variant_gri" },
  { product_id: "prod_tile", key: "gri-ardezie-angoba", label: "Gri ardezie angobă", variant_id: "variant_tile" },
  { product_id: "prod_paint", key: "rosu", label: "Rosu", variant_id: "variant_rosu" },
]

const onlyTile = colorFacetsForProducts(entries, ["prod_tile"], [])
assert.deepEqual(onlyTile.map((facet) => facet.key), ["gri-ardezie-angoba"])

const full = colorFacetsForProducts(entries, ["prod_grund", "prod_tile", "prod_paint"], ["gri"])
assert.deepEqual(
  full.map((facet) => facet.key),
  ["gri", "gri-ardezie-angoba", "rosu"]
)
assert.equal(full.find((facet) => facet.key === "gri")?.label, "Gri")

const griProducts = ["prod_grund", "prod_tile", "prod_paint"].filter((id) =>
  entries.some((entry) => entry.product_id === id && entry.key === "gri")
)
assert.deepEqual(griProducts, ["prod_grund"])

console.log("product-colors facet tests passed")
