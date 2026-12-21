'use client'

import { Loader2, Percent, Plus, Save, Tag, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { saveCompanyPrices } from '@/features/partners/actions/saveCompanyProfile.action'
import type { CompanyPriceInput, CompanyProfile } from '@/features/partners/types'
import { Badge } from '../ui'

/**
 * Pestaña "Precios pactados" del perfil de empresa (spec-perfil-empresa §3.2 + decisión 2026-11-20):
 * un porcentaje de descuento sobre lista para todos los planes, y excepciones por plan con precio fijo.
 * Regla de cobro al activar: precio pactado por plan › porcentaje › lista. La tabla muestra el precio
 * resultante de cada plan en vivo.
 */

const inputStyle = {
  background: 'var(--input)',
  border: '1px solid var(--border)',
  color: 'var(--foreground)',
} as const

const mxn = (n: number) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })
const today = () => new Date().toISOString().slice(0, 10)

interface PriceRow {
  subscriptionPlanId: number | ''
  priceMxn: string
  validFrom: string
  validTo: string
}

const PERIOD_LABEL: Record<string, string> = {
  monthly: 'Mensual',
  month: 'Mensual',
  semester: 'Semestral',
  semiannual: 'Semestral',
  annual: 'Anual',
  year: 'Anual',
  yearly: 'Anual',
  once: 'Único',
  one_time: 'Único',
}

function applyPct(list: number, pct: number): number {
  return Math.max(0, Math.round(list * (1 - Math.min(100, Math.max(0, pct)) / 100) * 100) / 100)
}

export function PreciosPactadosTab({ profile, onSaved }: { profile: CompanyProfile; onSaved: () => void }) {
  const [pct, setPct] = useState<string>(profile.discountPercent != null && profile.discountPercent > 0 ? String(profile.discountPercent) : '')
  const [rows, setRows] = useState<PriceRow[]>(() =>
    profile.prices.map((p) => ({
      subscriptionPlanId: p.subscriptionPlanId,
      priceMxn: String(p.priceMxn),
      validFrom: p.validFrom.slice(0, 10),
      validTo: p.validTo?.slice(0, 10) ?? '',
    })),
  )
  // Planes sin descuento (decisión 2026-12-08): el porcentaje no les aplica; cobran lista salvo precio fijo.
  const [excluded, setExcluded] = useState<Set<number>>(() => new Set(profile.excludedPlanIds ?? []))
  const toggleExcluded = (planId: number) =>
    setExcluded((prev) => {
      const next = new Set(prev)
      if (next.has(planId)) next.delete(planId)
      else next.add(planId)
      return next
    })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const pctNum = pct.trim() === '' ? 0 : Number(pct)
  const pctValid = pct.trim() === '' || (Number.isFinite(pctNum) && pctNum >= 0 && pctNum <= 100)

  const planById = useMemo(() => new Map(profile.planOptions.map((p) => [p.id, p])), [profile.planOptions])
  const overrideByPlan = useMemo(() => {
    const m = new Map<number, number>()
    for (const r of rows) if (r.subscriptionPlanId !== '' && r.priceMxn.trim() !== '') m.set(Number(r.subscriptionPlanId), Number(r.priceMxn))
    return m
  }, [rows])

  const update = (i: number, patch: Partial<PriceRow>) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))
  const addRow = () => setRows((prev) => [...prev, { subscriptionPlanId: '', priceMxn: '', validFrom: today(), validTo: '' }])

  const rowsValid = rows.every(
    (r) => r.subscriptionPlanId !== '' && r.priceMxn.trim() !== '' && Number(r.priceMxn) >= 0 && r.validFrom !== '',
  )
  const valid = rowsValid && pctValid

  const submit = async () => {
    if (!valid || saving) return
    setSaving(true)
    setError(null)
    setSaved(false)
    const prices: CompanyPriceInput[] = rows.map((r) => ({
      subscriptionPlanId: Number(r.subscriptionPlanId),
      priceMxn: Number(r.priceMxn),
      validFrom: r.validFrom,
      validTo: r.validTo || null,
    }))
    const res = await saveCompanyPrices(profile.partnershipId, prices, pctNum > 0 ? pctNum : null, Array.from(excluded))
    setSaving(false)
    if (!res.success) {
      setError(res.error.message)
      return
    }
    setSaved(true)
    onSaved()
  }

  if (!profile.hasProfile)
    return (
      <div className="p-3 rounded-xl text-[13px]" style={{ background: 'var(--violet-soft)', color: 'var(--violet-ink)' }}>
        Primero guarda los datos de la empresa para capturar sus precios.
      </div>
    )

  const plans = [...profile.planOptions].sort((a, b) => a.name.localeCompare(b.name))
  const allApplied = plans.every((p) => !excluded.has(p.id))

  return (
    <div className="flex flex-col gap-4">
      {/* ── Descuento general ── */}
      <div
        className="rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-4"
        style={{ background: 'var(--hero-brand-soft)', border: '1px solid var(--border)' }}
      >
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: 'var(--brand-100)', color: 'var(--brand-700)' }}
        >
          <Percent size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[14px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
            Descuento sobre precio de lista
          </div>
          <div className="text-[12.5px] mt-0.5" style={{ color: 'var(--ink-500)' }}>
            Aplica a todos los planes y servicios de la empresa. Si un plan tiene precio fijo abajo, ese manda.
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={pct}
              onChange={(e) => setPct(e.target.value)}
              placeholder="0"
              className="w-[110px] pl-3 pr-8 py-2.5 rounded-xl text-[16px] font-extrabold text-right outline-none"
              style={{ ...inputStyle, ...(pctValid ? {} : { borderColor: 'var(--danger-ink)' }) }}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[13px] font-bold" style={{ color: 'var(--ink-500)' }}>
              %
            </span>
          </div>
          <div className="flex gap-1">
            {[10, 20, 30, 40].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setPct(String(v))}
                className="ui-press px-2.5 py-1.5 rounded-full text-[12px] font-bold cursor-pointer"
                style={
                  pctNum === v
                    ? { background: 'var(--ink-900)', color: 'white' }
                    : { background: 'var(--card)', color: 'var(--ink-700)', border: '1px solid var(--border)' }
                }
              >
                {v}%
              </button>
            ))}
          </div>
        </div>
      </div>
      {!pctValid && (
        <div className="text-[12.5px]" style={{ color: 'var(--danger-ink)' }}>
          El descuento debe estar entre 0 y 100.
        </div>
      )}

      {/* ── Vista previa por plan ── */}
      <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
        <div className="px-4 py-3 flex items-center justify-between gap-2 flex-wrap" style={{ background: 'var(--ink-50)' }}>
          <div className="text-[13px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
            Lo que pagará la empresa por activación
          </div>
          <div className="text-[12px]" style={{ color: 'var(--ink-500)' }}>
            {pctNum > 0 ? `${pctNum}% sobre lista` : 'Precio de lista'}
            {overrideByPlan.size > 0 ? ` · ${overrideByPlan.size} ${overrideByPlan.size === 1 ? 'precio fijo' : 'precios fijos'}` : ''}
            {excluded.size > 0 ? ` · ${excluded.size} sin descuento` : ''}
          </div>
        </div>
        <div className="max-h-[260px] overflow-auto">
          <table className="w-full text-[13px]">
            <thead className="sticky top-0" style={{ background: 'var(--card)' }}>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                <th className="px-4 py-2 text-center font-bold whitespace-nowrap" style={{ color: 'var(--ink-500)' }}>
                  Aplica
                  <button
                    type="button"
                    onClick={() => setExcluded(allApplied ? new Set(plans.map((p) => p.id)) : new Set())}
                    className="ml-1.5 text-[11px] font-bold underline underline-offset-2 hover:opacity-80"
                    style={{ color: 'var(--brand-700)' }}
                    title={allApplied ? 'Quitar el descuento a todos los planes' : 'Aplicar el descuento a todos los planes'}
                  >
                    {allApplied ? 'ninguno' : 'todos'}
                  </button>
                </th>
                <th className="px-4 py-2 text-left font-bold" style={{ color: 'var(--ink-500)' }}>Plan</th>
                <th className="px-4 py-2 text-right font-bold whitespace-nowrap" style={{ color: 'var(--ink-500)' }}>Lista</th>
                <th className="px-4 py-2 text-right font-bold whitespace-nowrap" style={{ color: 'var(--ink-500)' }}>Empresa</th>
                <th className="px-4 py-2 text-left font-bold" style={{ color: 'var(--ink-500)' }}>Origen</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((p) => {
                const fixed = overrideByPlan.get(p.id)
                const isExcluded = excluded.has(p.id)
                const price = fixed != null ? fixed : pctNum > 0 && !isExcluded ? applyPct(p.listPrice, pctNum) : p.listPrice
                const changed = price !== p.listPrice
                return (
                  <tr key={p.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="px-4 py-2 text-center">
                      <input type="checkbox" checked={!isExcluded} onChange={() => toggleExcluded(p.id)} aria-label={`Aplicar descuento a ${p.name}`} className="w-4 h-4 cursor-pointer accent-[var(--brand-600)]" />
                    </td>
                    <td className="px-4 py-2">
                      <div className="font-semibold" style={{ color: 'var(--ink-900)' }}>{p.name}</div>
                      <div className="text-[11.5px]" style={{ color: 'var(--ink-400)' }}>{PERIOD_LABEL[p.billingPeriod?.toLowerCase()] ?? p.billingPeriod}</div>
                    </td>
                    <td className="px-4 py-2 text-right whitespace-nowrap" style={{ color: changed ? 'var(--ink-400)' : 'var(--ink-900)', textDecoration: changed ? 'line-through' : 'none' }}>
                      {mxn(p.listPrice)}
                    </td>
                    <td className="px-4 py-2 text-right whitespace-nowrap font-extrabold" style={{ color: changed ? 'var(--brand-700)' : 'var(--ink-900)' }}>
                      {mxn(price)}
                    </td>
                    <td className="px-4 py-2">
                      {fixed != null ? <Badge kind="amber">Precio fijo</Badge> : isExcluded ? <Badge>Sin descuento</Badge> : pctNum > 0 ? <Badge kind="brand">{pctNum}% desc.</Badge> : <Badge>Lista</Badge>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Excepciones por plan ── */}
      <div className="flex items-center gap-2">
        <Tag size={14} style={{ color: 'var(--ink-500)' }} />
        <div className="text-[13px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
          Precios fijos por plan
        </div>
        <div className="text-[12px]" style={{ color: 'var(--ink-500)' }}>
          (opcional; ganan sobre el porcentaje)
        </div>
      </div>

      {rows.length > 0 && (
        <div className="flex flex-col gap-2">
          {rows.map((r, i) => {
            const plan = r.subscriptionPlanId !== '' ? planById.get(Number(r.subscriptionPlanId)) : undefined
            return (
              <div
                key={i}
                className="ui-section-enter grid grid-cols-1 sm:grid-cols-[1.6fr_1fr_1fr_1fr_auto] gap-2 items-end p-3 rounded-xl"
                style={{ background: 'var(--ink-50)', border: '1px solid var(--border)' }}
              >
                <Field label="Plan">
                  <select
                    value={r.subscriptionPlanId}
                    onChange={(e) => update(i, { subscriptionPlanId: e.target.value === '' ? '' : Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg text-[13px] outline-none cursor-pointer"
                    style={inputStyle}
                  >
                    <option value="">Selecciona…</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · lista {mxn(p.listPrice)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Precio fijo" hint={plan ? `Lista: ${mxn(plan.listPrice)}` : undefined}>
                  <input type="number" min={0} step="0.01" value={r.priceMxn} onChange={(e) => update(i, { priceMxn: e.target.value })} className="w-full px-3 py-2 rounded-lg text-[13px] outline-none" style={inputStyle} />
                </Field>
                <Field label="Desde">
                  <input type="date" value={r.validFrom} onChange={(e) => update(i, { validFrom: e.target.value })} className="w-full px-3 py-2 rounded-lg text-[13px] outline-none" style={inputStyle} />
                </Field>
                <Field label="Hasta" hint="Vacío = sin fin">
                  <input type="date" value={r.validTo} onChange={(e) => update(i, { validTo: e.target.value })} className="w-full px-3 py-2 rounded-lg text-[13px] outline-none" style={inputStyle} />
                </Field>
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.filter((_, idx) => idx !== i))}
                  aria-label="Quitar precio"
                  className="ui-press w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer"
                  style={{ background: 'var(--coral-soft)', color: 'var(--violet-ink)' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl text-[13px]" style={{ background: 'var(--danger-soft)', color: 'var(--danger-ink)' }}>
          {error}
        </div>
      )}
      {saved && (
        <div className="p-3 rounded-xl text-[13px]" style={{ background: 'var(--brand-50)', color: 'var(--brand-700)' }}>
          Precios guardados.
        </div>
      )}

      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={addRow}
          className="ui-press inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-bold cursor-pointer"
          style={{ background: 'var(--ink-50)', color: 'var(--ink-700)', border: '1px solid var(--border)' }}
        >
          <Plus size={14} /> Agregar precio fijo
        </button>
        <button
          type="button"
          onClick={() => void submit()}
          disabled={!valid || saving}
          className="ui-press px-5 py-2.5 rounded-full font-bold text-[13.5px] inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}
        >
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          Guardar precios
        </button>
      </div>
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[12px] font-bold mb-1.5" style={{ color: 'var(--ink-700)' }}>{label}</label>
      {children}
      {hint && <div className="text-[11.5px] mt-1" style={{ color: 'var(--ink-400)' }}>{hint}</div>}
    </div>
  )
}
