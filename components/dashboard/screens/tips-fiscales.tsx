'use client'

import { Eye, Loader2, Plus, Save, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  getTipCatalog,
  getTipCatalogOptions,
  previewTipTemplate,
  saveTipCatalog,
  setTipCatalogActive,
} from '@/features/tips/actions/tips.action'
import {
  PLATFORM_KIND_LABEL,
  RULE_TYPE_HINT,
  type SaveTipCatalogInput,
  TIP_CATEGORY_LABEL,
  TIP_KIND_LABEL,
  TIP_SEVERITY_LABEL,
  type TipCatalogItem,
  type TipCatalogOptions,
  type TipCategory,
  type TipKind,
  type TipSeverity,
} from '@/features/tips/types'
import { MONO } from '../constants'
import { Modal } from '../modal'
import { severityBadgeKind } from '../tips/tip-ui'
import { Badge, Btn, Card, ErrorState, HelpBox } from '../ui'

const inputStyle = { background: 'var(--input)', border: '1px solid var(--border)', color: 'var(--foreground)' } as const
const inputClass = 'w-full px-3 py-2 rounded-lg text-[13.5px]'

/**
 * Catálogo de tips fiscales por régimen (spec-tips-fiscales §6, Fiscal.AdministrarTips): lista, alta y
 * edición de plantilla/reglas/regímenes, activar o desactivar y vista previa con datos de ejemplo.
 */
export function TipsFiscalesScreen() {
  const [items, setItems] = useState<TipCatalogItem[]>([])
  const [options, setOptions] = useState<TipCatalogOptions | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [regime, setRegime] = useState('')
  const [text, setText] = useState('')
  const [editing, setEditing] = useState<TipCatalogItem | 'new' | null>(null)
  const [toggling, setToggling] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const [cat, opts] = await Promise.all([getTipCatalog(), getTipCatalogOptions()])
    if (cat.success) {
      setItems(cat.value)
      setError(null)
    } else {
      setError(cat.error.message)
    }
    if (opts.success) setOptions(opts.value)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const shown = useMemo(() => {
    const q = text.trim().toLowerCase()
    return items.filter(
      (t) =>
        (!regime || t.regimes.some((r) => r.satCode === regime)) &&
        (!q || t.code.toLowerCase().includes(q) || t.title.toLowerCase().includes(q) || t.template.toLowerCase().includes(q)),
    )
  }, [items, regime, text])

  const toggle = async (t: TipCatalogItem) => {
    setToggling(t.id)
    const res = await setTipCatalogActive(t.id, !t.isActive)
    if (res.success) setItems((prev) => prev.map((x) => (x.id === t.id ? { ...res.value, activeTaxpayers: x.activeTaxpayers } : x)))
    else setError(res.error.message)
    setToggling(null)
  }

  const onSaved = (saved: TipCatalogItem) => {
    setItems((prev) => {
      const exists = prev.some((x) => x.id === saved.id)
      const next = exists
        ? prev.map((x) => (x.id === saved.id ? { ...saved, activeTaxpayers: x.activeTaxpayers } : x))
        : [...prev, saved]
      return next.sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code))
    })
    setEditing(null)
  }

  return (
    <div className="flex flex-col gap-4 h-full">
      <HelpBox>
        Cada tip es una plantilla con huecos más una o varias reglas; el cliente lo ve cuando todas se cumplen.
        Cambiar la plantilla aplica a partir de la siguiente evaluación: lo que ya vio el cliente no se reescribe.
      </HelpBox>

      <Card>
        <div className="p-4 flex flex-col sm:flex-row gap-2">
          <select value={regime} onChange={(e) => setRegime(e.target.value)} className={`${inputClass} sm:w-[260px]`} style={inputStyle}>
            <option value="">Todos los regímenes</option>
            {(options?.regimes ?? []).map((r) => (
              <option key={r.id} value={r.satCode}>
                {r.satCode} · {r.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Buscar por clave, título o texto…"
            className={`${inputClass} flex-1 min-w-0`}
            style={inputStyle}
          />
          <Btn kind="primary" onClick={() => setEditing('new')} disabled={!options}>
            <Plus size={16} /> Nuevo tip
          </Btn>
        </div>
      </Card>

      <Card className="flex-1 min-h-[480px] flex flex-col">
        <div className="px-5 py-4 flex items-center justify-between flex-wrap gap-2 border-b shrink-0" style={{ borderColor: 'var(--border)' }}>
          <div className="text-[15px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
            {loading ? 'Cargando…' : `${shown.length} de ${items.length} tips`}
          </div>
        </div>

        {error ? (
          <div className="flex-1 flex flex-col justify-center">
            <ErrorState message={error} />
          </div>
        ) : loading ? (
          <div className="flex-1 px-5 py-10 flex items-center justify-center gap-2" style={{ color: 'var(--ink-500)' }}>
            <Loader2 size={18} className="animate-spin" /> Cargando catálogo…
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10">
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['Clave', 'Tip', 'Tipo', 'Categoría', 'Severidad', 'Regímenes', 'Reglas', 'Vigente en', 'Activo', ''].map((h) => (
                    <th key={h} className="px-5 py-3 text-left font-extrabold whitespace-nowrap" style={{ color: 'var(--ink-700)', background: 'var(--card)' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((t) => (
                  <tr key={t.id} style={{ borderBottom: '1px solid var(--border)', opacity: t.isActive ? 1 : 0.6 }}>
                    <td className="px-5 py-3">
                      <code style={{ ...MONO, fontSize: '11.5px', color: 'var(--ink-900)' }}>{t.code}</code>
                    </td>
                    <td className="px-5 py-3 min-w-[280px] max-w-[460px]">
                      <div className="font-bold text-[13.5px]" style={{ color: 'var(--ink-900)' }}>
                        {t.title}
                      </div>
                      <div
                        className="text-[12.5px] leading-snug mt-0.5"
                        style={{ color: 'var(--ink-500)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                      >
                        {t.template}
                      </div>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-[13px]">{TIP_KIND_LABEL[t.kind]}</td>
                    <td className="px-5 py-3 whitespace-nowrap text-[13px]">{TIP_CATEGORY_LABEL[t.category]}</td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <Badge kind={severityBadgeKind(t.severity)}>{TIP_SEVERITY_LABEL[t.severity]}</Badge>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-[12.5px]">
                      {t.regimes.map((r) => (r.platformKind ? `${r.satCode}·${PLATFORM_KIND_LABEL[r.platformKind]}` : r.satCode)).join(', ')}
                    </td>
                    <td className="px-5 py-3 text-[12.5px] max-w-[260px]">
                      {t.rules.map((r) => r.ruleType).join(' + ')}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-[13px] text-right">{t.activeTaxpayers}</td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggle(t)}
                        disabled={toggling === t.id}
                        className="text-[12px] font-bold px-2.5 py-1 rounded-full"
                        style={
                          t.isActive
                            ? { background: 'var(--brand-50)', color: 'var(--brand-700)' }
                            : { background: 'var(--ink-50)', color: 'var(--ink-500)' }
                        }
                      >
                        {toggling === t.id ? '…' : t.isActive ? 'Activo' : 'Inactivo'}
                      </button>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <Btn kind="ghost" size="sm" onClick={() => setEditing(t)}>
                        Editar
                      </Btn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shown.length === 0 && (
              <div className="text-center py-8" style={{ color: 'var(--ink-500)' }}>
                No hay tips con estos filtros
              </div>
            )}
          </div>
        )}
      </Card>

      {editing && options && (
        <TipEditorModal
          tip={editing === 'new' ? null : editing}
          options={options}
          onClose={() => setEditing(null)}
          onSaved={onSaved}
        />
      )}
    </div>
  )
}

// ───────────────────────── Editor ─────────────────────────

interface RuleDraft {
  key: number
  ruleType: string
  paramsJson: string
}

function toInput(tip: TipCatalogItem | null): SaveTipCatalogInput {
  return {
    id: tip?.id ?? null,
    code: tip?.code ?? '',
    kind: tip?.kind ?? 2,
    category: tip?.category ?? 1,
    severity: tip?.severity ?? 2,
    title: tip?.title ?? '',
    template: tip?.template ?? '',
    actionLabel: tip?.actionLabel ?? null,
    actionScreen: tip?.actionScreen ?? null,
    sortOrder: tip?.sortOrder ?? 100,
    isActive: tip?.isActive ?? true,
    regimes: tip?.regimes.map((r) => ({ satCode: r.satCode, platformKind: r.platformKind })) ?? [],
    rules: tip?.rules.map((r) => ({ ruleType: r.ruleType, paramsJson: r.paramsJson })) ?? [],
  }
}

function TipEditorModal({
  tip,
  options,
  onClose,
  onSaved,
}: {
  tip: TipCatalogItem | null
  options: TipCatalogOptions
  onClose: () => void
  onSaved: (saved: TipCatalogItem) => void
}) {
  const [form, setForm] = useState<SaveTipCatalogInput>(() => toInput(tip))
  const [rules, setRules] = useState<RuleDraft[]>(() =>
    (tip?.rules ?? []).map((r, i) => ({ key: i + 1, ruleType: r.ruleType, paramsJson: prettyJson(r.paramsJson) })),
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [previewing, setPreviewing] = useState(false)

  const set = <K extends keyof SaveTipCatalogInput>(k: K, v: SaveTipCatalogInput[K]) => setForm((f) => ({ ...f, [k]: v }))

  const hasRegime = (satCode: string, platformKind: 0 | 1 | 2 | 3) =>
    form.regimes.some((r) => r.satCode === satCode && r.platformKind === platformKind)
  const toggleRegime = (satCode: string, platformKind: 0 | 1 | 2 | 3) =>
    set(
      'regimes',
      hasRegime(satCode, platformKind)
        ? form.regimes.filter((r) => !(r.satCode === satCode && r.platformKind === platformKind))
        : [...form.regimes, { satCode, platformKind }],
    )

  const doPreview = async () => {
    setPreviewing(true)
    const res = await previewTipTemplate(form.template)
    setPreview(res.success ? res.value : res.error.message)
    setPreviewing(false)
  }

  const save = async () => {
    setSaving(true)
    setError(null)
    const payload: SaveTipCatalogInput = {
      ...form,
      code: form.code.trim().toUpperCase(),
      rules: rules.map((r) => ({ ruleType: r.ruleType, paramsJson: r.paramsJson.trim() || '{}' })),
    }
    const res = await saveTipCatalog(payload)
    if (res.success) onSaved(res.value)
    else setError(res.error.message)
    setSaving(false)
  }

  const platformKinds: (0 | 1 | 2 | 3)[] = [0, 1, 2, 3]

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={tip ? `Editar ${tip.code}` : 'Nuevo tip'}
      subtitle="Huecos disponibles en la plantilla: {lista} {n} {mes} {anio} {plataformas} {categorias} {periodos} {ingresosAnuales} {tope} {uso} {efirmaLinea} {emisor} {serie} {folio} {total} {fecha}"
      maxWidth={860}
      footer={
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-[12.5px]" style={{ color: 'var(--coral-ink, #b4232c)' }}>
            {error}
          </div>
          <div className="flex gap-2">
            <Btn kind="ghost" onClick={onClose} disabled={saving}>
              Cancelar
            </Btn>
            <Btn kind="primary" onClick={save} disabled={saving}>
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Guardar
            </Btn>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Clave">
            <input value={form.code} onChange={(e) => set('code', e.target.value)} className={inputClass} style={{ ...inputStyle, ...MONO }} placeholder="T612_SIN_INTERNET" />
          </Field>
          <Field label="Tipo">
            <select value={form.kind} onChange={(e) => set('kind', Number(e.target.value) as TipKind)} className={inputClass} style={inputStyle}>
              {([1, 2, 3, 4] as TipKind[]).map((k) => (
                <option key={k} value={k}>
                  {TIP_KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Orden">
            <input type="number" value={form.sortOrder} onChange={(e) => set('sortOrder', Number(e.target.value) || 0)} className={inputClass} style={inputStyle} />
          </Field>
          <Field label="Categoría">
            <select value={form.category} onChange={(e) => set('category', Number(e.target.value) as TipCategory)} className={inputClass} style={inputStyle}>
              {([1, 2, 3, 4] as TipCategory[]).map((k) => (
                <option key={k} value={k}>
                  {TIP_CATEGORY_LABEL[k]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Severidad">
            <select value={form.severity} onChange={(e) => set('severity', Number(e.target.value) as TipSeverity)} className={inputClass} style={inputStyle}>
              {([1, 2, 3] as TipSeverity[]).map((k) => (
                <option key={k} value={k}>
                  {TIP_SEVERITY_LABEL[k]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Activo">
            <label className="flex items-center gap-2 text-[13.5px] h-[38px]">
              <input type="checkbox" checked={form.isActive} onChange={(e) => set('isActive', e.target.checked)} /> Se evalúa y se muestra
            </label>
          </Field>
        </div>

        <Field label="Título (tarjeta)">
          <input value={form.title} onChange={(e) => set('title', e.target.value)} className={inputClass} style={inputStyle} maxLength={120} />
        </Field>

        <Field label="Plantilla (texto al cliente)">
          <textarea value={form.template} onChange={(e) => set('template', e.target.value)} className={inputClass} style={{ ...inputStyle, minHeight: 96 }} />
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <Btn kind="ghost" size="sm" onClick={doPreview} disabled={previewing || !form.template.trim()}>
              {previewing ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />} Vista previa con datos de ejemplo
            </Btn>
            {preview && (
              <div className="text-[13px] leading-relaxed px-3 py-2 rounded-lg flex-1 min-w-[240px]" style={{ background: 'var(--ink-50)', color: 'var(--ink-700)' }}>
                {preview}
              </div>
            )}
          </div>
        </Field>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="Botón de acción (opcional)">
            <input value={form.actionLabel ?? ''} onChange={(e) => set('actionLabel', e.target.value || null)} className={inputClass} style={inputStyle} placeholder="Ver facturas" maxLength={60} />
          </Field>
          <Field label="Pantalla del cliente">
            <select value={form.actionScreen ?? ''} onChange={(e) => set('actionScreen', e.target.value || null)} className={inputClass} style={inputStyle}>
              <option value="">Sin acción</option>
              {options.screens.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Regímenes (el 625 por subtipo; Todos = cualquier subtipo)">
          <div className="flex flex-col gap-1.5">
            {options.regimes.map((r) => (
              <div key={r.id} className="flex items-center gap-3 flex-wrap text-[13px]">
                <span className="w-[200px] font-semibold" style={{ color: 'var(--ink-700)' }}>
                  {r.satCode} · {r.name.length > 28 ? `${r.name.slice(0, 28)}…` : r.name}
                </span>
                {(r.satCode === '625' ? platformKinds : ([0] as (0 | 1 | 2 | 3)[])).map((pk) => (
                  <label key={pk} className="flex items-center gap-1">
                    <input type="checkbox" checked={hasRegime(r.satCode, pk)} onChange={() => toggleRegime(r.satCode, pk)} />
                    {r.satCode === '625' ? PLATFORM_KIND_LABEL[pk] : 'Aplica'}
                  </label>
                ))}
              </div>
            ))}
          </div>
        </Field>

        <Field label="Reglas (todas deben cumplirse)">
          <div className="flex flex-col gap-3">
            {rules.map((r) => (
              <div key={r.key} className="rounded-xl p-3 flex flex-col gap-2" style={{ border: '1px solid var(--border)' }}>
                <div className="flex items-center gap-2">
                  <select
                    value={r.ruleType}
                    onChange={(e) => setRules((prev) => prev.map((x) => (x.key === r.key ? { ...x, ruleType: e.target.value } : x)))}
                    className={`${inputClass} flex-1`}
                    style={inputStyle}
                  >
                    {options.ruleTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={() => setRules((prev) => prev.filter((x) => x.key !== r.key))} className="p-2 rounded-lg" style={{ color: 'var(--ink-500)' }} title="Quitar regla">
                    <Trash2 size={16} />
                  </button>
                </div>
                <div className="text-[12px]" style={{ color: 'var(--ink-500)' }}>
                  {RULE_TYPE_HINT[r.ruleType] ?? ''}
                </div>
                <textarea
                  value={r.paramsJson}
                  onChange={(e) => setRules((prev) => prev.map((x) => (x.key === r.key ? { ...x, paramsJson: e.target.value } : x)))}
                  className={inputClass}
                  style={{ ...inputStyle, ...MONO, fontSize: '12px', minHeight: 64 }}
                  placeholder='{"clasificaciones":["Gasolina, combustibles y aceites"],"meses":3}'
                />
              </div>
            ))}
            <div>
              <Btn
                kind="ghost"
                size="sm"
                onClick={() => setRules((prev) => [...prev, { key: Date.now(), ruleType: options.ruleTypes[0] ?? 'Siempre', paramsJson: '{}' }])}
              >
                <Plus size={14} /> Agregar regla
              </Btn>
            </div>
            <details className="text-[12px]" style={{ color: 'var(--ink-500)' }}>
              <summary className="cursor-pointer font-bold">Categorías del clasificador disponibles ({options.categories.length})</summary>
              <div className="mt-1 leading-relaxed">{options.categories.join(' · ')}</div>
            </details>
          </div>
        </Field>
      </div>
    </Modal>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[12px] font-extrabold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-500)' }}>
        {label}
      </div>
      {children}
    </div>
  )
}

function prettyJson(json: string): string {
  try {
    return JSON.stringify(JSON.parse(json))
  } catch {
    return json
  }
}
