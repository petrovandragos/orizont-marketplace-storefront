import assert from "node:assert/strict"
import {
  mergeGuides,
  mergeSpecRows,
  parseLinkuri,
  parseSpecificatii,
} from "./pdp-metadata"

const hidden = new Set([
  "brand",
  "pricing_unit",
  "packaging",
  "vendor",
  "_score",
  "guides",
  "images",
  "specificatii",
  "linkuri",
])

const specs = parseSpecificatii(
  "Grosime: 0,5 mm\r\nCuloare\tRosu Oxid\nGreutate - 4 kg\nFără separator\n\nRAL: 8017: mat\nNota: linie\\nA doua: da"
)
assert.deepEqual(specs, [
  { label: "Grosime", value: "0,5 mm" },
  { label: "Culoare", value: "Rosu Oxid" },
  { label: "Greutate", value: "4 kg" },
  { label: null, value: "Fără separator" },
  { label: "RAL", value: "8017: mat" },
  { label: "Nota", value: "linie" },
  { label: "A doua", value: "da" },
])

assert.deepEqual(
  parseSpecificatii("Lățime – 1250 mm"),
  [{ label: "Lățime", value: "1250 mm" }]
)

assert.deepEqual(parseLinkuri("Fișă: https://cdn.example/fisa.pdf\nhttps://cdn.example/doar.pdf\nftp://nu.se.ia\nGresit: javascript:alert(1)"), [
  { name: "Fișă", url: "https://cdn.example/fisa.pdf" },
  { name: "Document", url: "https://cdn.example/doar.pdf" },
])

const rows = mergeSpecRows(
  {
    grosime: "0,45 mm",
    specificatii: "Grosime: 0,5 mm\nCuloare: Gri\nDoar text",
    linkuri: "ignorat",
  },
  {
    specificatii: "Culoare: Roșu\nExtra: da",
  },
  hidden
)
assert.deepEqual(rows, [
  { label: "grosime", value: "0,45 mm" },
  { label: null, value: "Doar text" },
  { label: "Culoare", value: "Roșu" },
  { label: "Extra", value: "da" },
])

const guides = mergeGuides(
  {
    guides: [{ name: "Montaj", url: "/montaj.pdf" }],
    linkuri: "Fișă: https://cdn.example/fisa.pdf\nMontaj: https://cdn.example/alt.pdf",
  },
  {
    linkuri: "Fișă: https://cdn.example/varianta.pdf",
  }
)
assert.deepEqual(guides, [
  { name: "Montaj", url: "/montaj.pdf" },
  { name: "Fișă", url: "https://cdn.example/varianta.pdf" },
])

console.log("pdp-metadata tests passed")
