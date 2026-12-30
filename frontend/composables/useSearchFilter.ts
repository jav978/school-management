export function normalizeSearchValue(raw: unknown): string {
  return String(raw ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function matchesSearchTokens(fields: unknown[], query: unknown): boolean {
  const q = normalizeSearchValue(query)
  if (!q) return true
  const haystack = normalizeSearchValue(fields.filter(Boolean).join(' '))
  const tokens = q.split(' ').filter(Boolean)
  return tokens.every(tok => haystack.includes(tok))
}

export const useSearchFilter = () => {
  return {
    normalizeSearchValue,
    matchesSearchTokens
  }
}
