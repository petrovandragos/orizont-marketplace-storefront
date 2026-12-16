export type SpecRow = {
  label: string | null
  value: string
}

export type GuideLink = {
  name: string
  url: string
}

type Meta = Record<string, unknown> | null | undefined

/** Real newlines, Windows endings, and literal \n sequences stored by admin. */
export function expandMetadataLines(raw: string): string {
  return raw.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n").replace(/\\r/g, "\n")
}

function linesOf(raw: string): string[] {
  const expanded = expandMetadataLines(raw)
  if (/[\r\n]/.test(expanded)) return expanded.split(/\r\n|\n|\r/)
  // The admin metadata field is a single-line input, so a pasted list can
  // arrive as one line joined by semicolons.
  if (expanded.includes(";")) return expanded.split(";")
  return [expanded]
}

function splitSpecLine(line: string): SpecRow {
  const colon = line.indexOf(":")
  if (colon !== -1) {
    const label = line.slice(0, colon).trim()
    const value = line.slice(colon + 1).trim()
    if (!label) return { label: null, value: value || line.trim() }
    return { label, value }
  }

  const tab = line.indexOf("\t")
  if (tab !== -1) {
    const label = line.slice(0, tab).trim()
    const value = line.slice(tab + 1).trim()
    if (!label) return { label: null, value: value || line.trim() }
    return { label, value }
  }

  const dash = line.match(/\s[-–]\s/)
  if (dash && dash.index != null) {
    const label = line.slice(0, dash.index).trim()
    const value = line.slice(dash.index + dash[0].length).trim()
    if (!label) return { label: null, value: value || line.trim() }
    return { label, value }
  }

  return { label: null, value: line.trim() }
}

/** Each non-empty line of a pasted spec block becomes one table row. */
export function parseSpecificatii(raw: unknown): SpecRow[] {
  if (typeof raw !== "string") return []
  const rows: SpecRow[] = []
  for (const line of linesOf(raw)) {
    if (!line.trim()) continue
    rows.push(splitSpecLine(line))
  }
  return rows
}

function httpUrl(token: string): string | null {
  const cleaned = token.replace(/[),.;]+$/, "")
  if (!/^https?:\/\//i.test(cleaned)) return null
  return cleaned
}

/** Each line is "Nume: https://...". Only http(s) links are kept. */
export function parseLinkuri(raw: unknown): GuideLink[] {
  if (typeof raw !== "string") return []
  const links: GuideLink[] = []
  for (const line of linesOf(raw)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const pattern = /https?:\/\/\S+/gi
    let from = 0
    let match: RegExpExecArray | null
    while ((match = pattern.exec(trimmed))) {
      const url = httpUrl(match[0])
      if (!url) continue
      const name = trimmed
        .slice(from, match.index)
        .replace(/[:;\s]+$/g, "")
        .trim()
      links.push({ name: name || "Document", url })
      from = match.index + match[0].length
    }
  }
  return links
}

export function specLabelKey(label: string): string {
  return label.replace(/_/g, " ").replace(/\s+/g, " ").trim().toLowerCase()
}

function isBlank(value: unknown): boolean {
  return typeof value === "string" && value.trim() === ""
}

function individualSpecs(meta: Meta, hidden: Set<string>): SpecRow[] {
  return Object.entries(meta ?? {})
    .filter(([key, value]) => !hidden.has(key) && !isBlank(value))
    .map(([key, value]) => ({
      label: key.replace(/_/g, " "),
      value: String(value ?? "—"),
    }))
}

function mergePaste(productRows: SpecRow[], variantRows: SpecRow[]): SpecRow[] {
  const variantLabels = new Set(
    variantRows
      .map((row) => (row.label ? specLabelKey(row.label) : null))
      .filter((label): label is string => !!label)
  )
  return [
    ...productRows.filter(
      (row) => !row.label || !variantLabels.has(specLabelKey(row.label))
    ),
    ...variantRows,
  ]
}

/**
 * Individual metadata keys stay, and they win over a pasted line with the
 * same label. A variant key replaces the product key, as before.
 */
export function mergeSpecRows(
  productMeta: Meta,
  variantMeta: Meta,
  hidden: Set<string>
): SpecRow[] {
  const productEntries = individualSpecs(productMeta, hidden)
  const variantEntries = individualSpecs(variantMeta, hidden)
  const variantKeys = new Set(variantEntries.map((row) => specLabelKey(row.label!)))
  const individual = [
    ...productEntries.filter((row) => !variantKeys.has(specLabelKey(row.label!))),
    ...variantEntries,
  ]
  const individualKeys = new Set(individual.map((row) => specLabelKey(row.label!)))

  const pasted = mergePaste(
    parseSpecificatii(productMeta?.specificatii),
    parseSpecificatii(variantMeta?.specificatii)
  ).filter((row) => !row.label || !individualKeys.has(specLabelKey(row.label)))

  return [...individual, ...pasted]
}

function guidesArray(value: unknown): GuideLink[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return []
    const guide = item as { name?: unknown; url?: unknown }
    if (typeof guide.name !== "string" || typeof guide.url !== "string") return []
    if (!guide.name.trim() || !guide.url.trim()) return []
    return [{ name: guide.name, url: guide.url }]
  })
}

function guidesFor(meta: Meta): GuideLink[] {
  const pasted = parseLinkuri(meta?.linkuri)
  const structured = guidesArray(meta?.guides)
  const structuredNames = new Set(structured.map((guide) => guide.name))
  return [
    ...pasted.filter((guide) => !structuredNames.has(guide.name)),
    ...structured,
  ]
}

/** guides[] still works. A variant document with the same name replaces the product one. */
export function mergeGuides(productMeta: Meta, variantMeta: Meta): GuideLink[] {
  const productGuides = guidesFor(productMeta)
  const variantGuides = guidesFor(variantMeta)
  const variantNames = new Set(variantGuides.map((guide) => guide.name))
  return [
    ...productGuides.filter((guide) => !variantNames.has(guide.name)),
    ...variantGuides,
  ]
}
