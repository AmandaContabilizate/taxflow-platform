'use client'

import { ChevronDown, ChevronRight } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { DISPLAY, MONO } from '../constants'
import { Divider } from '../ui'
import type { YearGroup } from './group-declarations'

interface Props<T> {
  groups: YearGroup<T>[]
  getKey: (item: T) => string | number
  renderItem: (item: T, index: number) => ReactNode
}

export function DeclarationYearGroups<T>({ groups, getKey, renderItem }: Props<T>) {
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set())

  const toggle = (year: number) =>
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (!next.delete(year)) next.add(year)
      return next
    })

  return (
    <div>
      {groups.map((g, gi) => {
        const open = !collapsed.has(g.year)
        const Chevron = open ? ChevronDown : ChevronRight
        return (
          <div key={g.year}>
            {gi > 0 && <Divider />}
            <button
              type="button"
              onClick={() => toggle(g.year)}
              aria-expanded={open}
              className="w-full flex items-center gap-2 px-5 py-3 text-left transition hover:opacity-90"
              style={{ background: 'var(--ink-50)' }}
            >
              <Chevron size={16} style={{ color: 'var(--ink-500)' }} />
              <span className="text-[16px] font-extrabold" style={{ ...DISPLAY, color: 'var(--ink-900)' }}>
                {g.year}
              </span>
              <span className="text-[12.5px]" style={{ color: 'var(--ink-500)' }}>
                {g.count} {g.count === 1 ? 'declaración' : 'declaraciones'}
              </span>
            </button>
            {open &&
              g.regimes.map((r) => (
                <div key={r.key}>
                  <Divider />
                  {!(g.regimes.length === 1 && !g.regimes[0].key) && (
                    <div
                      className="flex items-center gap-2 px-5 py-2 text-[12px]"
                      style={{ color: 'var(--ink-500)' }}
                    >
                      {r.satCode && (
                        <span className="font-bold" style={MONO}>
                          {r.satCode}
                        </span>
                      )}
                      <span className="font-semibold">{r.name}</span>
                      <span>· {r.items.length}</span>
                    </div>
                  )}
                  {r.items.map((item, i) => (
                    <div key={getKey(item)}>
                      <Divider />
                      {renderItem(item, i)}
                    </div>
                  ))}
                </div>
              ))}
          </div>
        )
      })}
    </div>
  )
}
