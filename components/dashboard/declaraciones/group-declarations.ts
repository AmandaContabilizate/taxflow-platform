export interface RegimeGroup<T> {
  key: string
  name: string
  satCode: string | null
  items: T[]
}

export interface YearGroup<T> {
  year: number
  count: number
  regimes: RegimeGroup<T>[]
}

export const NO_REGIME_NAME = 'Sin régimen'

export function groupByYearAndRegime<
  T extends { fiscalYear: number; regimeName?: string | null; regimeSatCode?: string | null },
>(items: T[], yearOrder: 'desc' | 'asc' = 'desc'): YearGroup<T>[] {
  const byYear = new Map<number, Map<string, RegimeGroup<T>>>()
  for (const item of items) {
    const regimes = byYear.get(item.fiscalYear) ?? new Map<string, RegimeGroup<T>>()
    byYear.set(item.fiscalYear, regimes)
    const name = item.regimeName || NO_REGIME_NAME
    const key = item.regimeName || ''
    const group = regimes.get(key) ?? { key, name, satCode: item.regimeSatCode ?? null, items: [] }
    group.items.push(item)
    regimes.set(key, group)
  }

  const years = Array.from(byYear.keys()).sort((a, b) => (yearOrder === 'asc' ? a - b : b - a))
  return years.map((year) => {
    const regimes = Array.from(byYear.get(year)!.values()).sort((a, b) => {
      if (!a.key) return 1
      if (!b.key) return -1
      return a.name.localeCompare(b.name)
    })
    return { year, count: regimes.reduce((n, r) => n + r.items.length, 0), regimes }
  })
}
