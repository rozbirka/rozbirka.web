export interface Preview {
  shared: string
  lists: Record<string, string[]>
  count: number
}

// Small requests, protected inputs and uploads keep their own inline previews.
// A legacy size/hash summary cannot establish what the user is approving.
export function parsePreview(
  raw: string,
  fingerprint: string,
): Preview | 'inline' | null {
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    if (!('length' in value) && !('lists' in value)) return 'inline'
    if (
      value['fingerprint'] !== fingerprint ||
      typeof value['count'] !== 'number' ||
      !Number.isSafeInteger(value['count']) ||
      value['count'] < 1 ||
      typeof value['shared'] !== 'string' ||
      !value['shared'] ||
      !value['lists'] ||
      typeof value['lists'] !== 'object' ||
      Array.isArray(value['lists'])
    )
      return null
    const lists: unknown[] = Object.values(value['lists'])
    if (
      lists.some(
        (rows) =>
          !Array.isArray(rows) ||
          !rows.length ||
          rows.some((row) => typeof row !== 'string' || !row),
      )
    )
      return null
    const primary = lists[0] as string[] | undefined
    if ((primary?.length ?? 1) !== value['count']) return null
    return {
      shared: value['shared'],
      count: value['count'],
      lists: value['lists'] as Preview['lists'],
    }
  } catch {
    return null
  }
}
