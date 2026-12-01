'use client'

type Props = {
  items: [label: string, count: number][]
  active: number
  onChange: (index: number) => void
  showCounts?: boolean
}

export function SubTabsConConteo({ items, active, onChange, showCounts = true }: Props) {
  return (
    <div className="flex p-1 rounded-xl" style={{ background: 'var(--muted)', border: '1px solid var(--border)' }}>
      {items.map(([label, count], i) => (
        <button
          key={label}
          onClick={() => onChange(i)}
          className="flex-1 px-4 py-2 rounded-lg text-[13px] font-bold transition"
          style={
            i === active
              ? { background: 'var(--card)', color: 'var(--ink-900)', boxShadow: 'var(--sh-1)' }
              : { background: 'transparent', color: 'var(--ink-500)' }
          }
        >
          {label}
          {showCounts && <span className="ml-1.5 font-semibold opacity-70">({count})</span>}
        </button>
      ))}
    </div>
  )
}
