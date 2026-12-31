'use client'

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'
import { createRole } from '@/features/roles/actions/createRole.action'
import { updateRole } from '@/features/roles/actions/updateRole.action'
import { getClaimsCatalog } from '@/features/roles/actions/getClaimsCatalog.action'
import { getPartners } from '@/features/partners/actions/getPartners.action'
import type { Partner } from '@/features/partners/types'
import type { ClaimCatalogItemDto, ClaimsDepartmentDto, RoleOverviewDto } from '@/features/roles/types'
import { DISPLAY, MASTER_NAV_SECTIONS, MODULE_CLAIMS } from '../constants'
import { Btn, Card } from '../ui'

/**
 * Sección del sidebar a la que pertenece cada módulo, derivada del mismo mapa
 * maestro del menú (los departamentos de la BD usan los nombres del sidebar).
 * Los dos cajones sin pantalla llevan sección propia.
 */
const SECTION_BY_MODULE = new Map<string, string>()
const MODULE_ORDER = new Map<string, number>()
{
  let i = 0
  for (const s of MASTER_NAV_SECTIONS) {
    for (const item of s.items) {
      if (s.section) SECTION_BY_MODULE.set(item.label, s.section)
      MODULE_ORDER.set(item.label, i++)
    }
  }
}
SECTION_BY_MODULE.set('Portal del cliente', 'APP DEL CLIENTE')
SECTION_BY_MODULE.set('Sistema interno', 'SISTEMA')
// Sistema interno va pegado al bloque SISTEMA del sidebar (las secciones se
// agrupan por contigüidad); Portal del cliente cierra la lista como su propia sección.
MODULE_ORDER.set('Sistema interno', 850)
MODULE_ORDER.set('Portal del cliente', 900)

/**
 * Lo mismo, pero por AspNetDepartaments.ModuleKey (= id del ítem del sidebar). Es el amarre
 * bueno: renombrar una etiqueta del menú ya no saca la tarjeta de su sección. Los cajones sin
 * pantalla llevan sección propia. Ver ContaboxPro.Backend/docs/permisos-y-departamentos.md.
 */
const SECTION_BY_KEY = new Map<string, string>()
const ORDER_BY_KEY = new Map<string, number>()
const LABEL_BY_KEY = new Map<string, string>()
{
  let i = 0
  for (const s of MASTER_NAV_SECTIONS) {
    for (const item of s.items) {
      if (s.section) SECTION_BY_KEY.set(item.id, s.section)
      ORDER_BY_KEY.set(item.id, i++)
      LABEL_BY_KEY.set(item.id, item.label)
    }
  }
}
const DRAWERS: { key: string; label: string; section: string; order: number }[] = [
  { key: 'cuenta', label: 'Cuenta y sesión', section: 'SISTEMA', order: 840 },
  { key: 'sistema-interno', label: 'Sistema interno', section: 'SISTEMA', order: 850 },
  { key: 'legado', label: 'Permisos sin uso', section: 'SISTEMA', order: 860 },
  { key: 'portal-cliente', label: 'Portal del cliente', section: 'APP DEL CLIENTE', order: 900 },
]
for (const d of DRAWERS) {
  SECTION_BY_KEY.set(d.key, d.section)
  ORDER_BY_KEY.set(d.key, d.order)
  LABEL_BY_KEY.set(d.key, d.label)
}
const UNPLACED_KEY = '__otros'
const UNPLACED_SECTION = 'OTROS'

/** Bloque dentro de una pantalla: sus claims de apertura (sub = null) o un subdepartamento. */
interface ModuleGroup {
  key: string
  label: string | null
  sortOrder: number
  claims: ClaimCatalogItemDto[]
}

/** Tarjeta del editor: una pantalla del sidebar (o cajón) con sus subdepartamentos. */
interface ModuleNode {
  key: string
  label: string
  section: string
  order: number
  groups: ModuleGroup[]
  /** Claims de departamentos sin ModuleKey (alguien los sembró fuera del menú). */
  unplaced?: boolean
}

function nodeClaims(n: ModuleNode): ClaimCatalogItemDto[] {
  return n.groups.flatMap((g) => g.claims)
}

/** Nombre técnico del permiso (ClaimValue); ClaimType suele ser genérico. */
function claimKey(c: ClaimCatalogItemDto): string {
  return c.claimValue || c.claimType
}

interface RoleEditorProps {
  /** Rol a editar; null = crear uno nuevo. */
  role: RoleOverviewDto | null
  onSaved: () => void
  onCancel: () => void
}

/**
 * Etiquetas en español para las claves técnicas del catálogo. Muchos claims
 * legacy no traen descripción y mostrar "GetMontlyIncome" no le dice nada a
 * un administrador. Fallback: separar el camelCase en palabras.
 */
const CLAIM_LABELS: Record<string, string> = {
  ViewRole: 'Ver roles y permisos',
  CreateRole: 'Crear roles',
  EditRole: 'Editar roles',
  DeleteRole: 'Eliminar roles',
  AssignRole: 'Asignar roles a usuarios',
  RemoveRole: 'Quitar roles a usuarios',
  CreateTaxpayer: 'Registrar contribuyentes',
  GetMontlyIncome: 'Ver ingresos mensuales',
}

/**
 * Paleta que rota por sección para que cada bloque tenga identidad propia y el
 * verde de marca quede reservado al estado "activo" (el switch). Tokens del tema,
 * conscientes de claro/oscuro.
 */
const SECTION_HUES = [
  { bar: 'var(--violet)', soft: 'var(--violet-soft)' },
  { bar: 'var(--sky)', soft: 'var(--sky-soft)' },
  { bar: 'var(--amber)', soft: 'var(--amber-soft)' },
  { bar: 'var(--coral)', soft: 'var(--coral-soft)' },
  { bar: 'var(--brand-500)', soft: 'var(--brand-100)' },
]

/**
 * Un permiso es "Acción" solo si su verbo escribe o modifica; todo lo demás
 * (Read/Get/View/List o claims sin verbo, como Dashboard.Ventas) es "Consulta".
 * Se deriva del claim, no hay metadato en el catálogo.
 */
const ACTION_VERB_RE =
  /^(Create|Update|Delete|Assign|Reassign|Approve|Manage|Send|Activate|Deactivate|Remove|Edit|Change|Load|Upload|Cancel|Add|Set|Generate|Process|Import|Export|Execute|Invite|Authorize|Run|Redeem|Force|Reactivar|Emitir|HardDelete|Adjust)/i

function isActionClaim(claimType: string): boolean {
  const action = claimType.split('.').pop() ?? claimType
  return ACTION_VERB_RE.test(action)
}

function claimLabel(claimType: string, description: string | null): string {
  if (description && description.trim() && description.trim() !== claimType) return description
  if (CLAIM_LABELS[claimType]) return CLAIM_LABELS[claimType]
  // "GerenciaComercial.ManagePartners" → "Gerencia Comercial · Manage Partners"
  return claimType
    .split('.')
    .map((part) => part.replace(/([a-z0-9])([A-Z])/g, '$1 $2'))
    .join(' · ')
}

/** Input con focus ring por token (`--ring`), tema claro/oscuro. */
function Field({
  value,
  onChange,
  placeholder,
  disabled,
  mono,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  disabled?: boolean
  mono?: boolean
}) {
  const [focused, setFocused] = useState(false)
  const style: CSSProperties = {
    background: 'var(--input)',
    border: `1px solid ${focused ? 'var(--ring)' : 'var(--border)'}`,
    boxShadow: focused ? '0 0 0 3px color-mix(in oklab, var(--ring) 22%, transparent)' : 'none',
    color: 'var(--foreground)',
    fontFamily: mono ? 'var(--font-mono)' : undefined,
  }
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      placeholder={placeholder}
      disabled={disabled}
      className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none transition disabled:opacity-60"
      style={style}
    />
  )
}

export function RoleEditor({ role, onSaved, onCancel }: RoleEditorProps) {
  const editing = role !== null

  const [name, setName] = useState(role?.name ?? '')
  const [displayName, setDisplayName] = useState(role?.displayName ?? '')
  const [description, setDescription] = useState(role?.description ?? '')
  const [selected, setSelected] = useState<Set<number>>(
    new Set((role?.claims ?? []).map((c) => c.claimCatalogId)),
  )
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set())

  const [departments, setDepartments] = useState<ClaimsDepartmentDto[]>([])
  const [loadingCatalog, setLoadingCatalog] = useState(false)
  const [catalogError, setCatalogError] = useState<string | null>(null)

  // Perfil Empresa (paso 12b): alianza dueña del rol (solo al crear). Con alianza, el catálogo se acota a Empresa.*
  const [partnershipId, setPartnershipId] = useState<number | ''>('')
  const [partners, setPartners] = useState<Partner[]>([])
  useEffect(() => {
    if (editing) return
    void (async () => {
      const res = await getPartners()
      if (res.success) setPartners(res.value.filter((p) => p.isActive))
    })()
  }, [editing])
  const scopedDepartments = useMemo<ClaimsDepartmentDto[]>(() => {
    if (!partnershipId) return departments
    return departments
      .map((d) => ({ ...d, claims: d.claims.filter((c) => c.claimValue.startsWith('Empresa.')) }))
      .filter((d) => d.claims.length > 0)
  }, [departments, partnershipId])

  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  // Estado original del rol para detectar cambios sin guardar (banner de la barra fija).
  const initialSelected = useMemo(
    () => new Set((role?.claims ?? []).map((c) => c.claimCatalogId)),
    [role],
  )
  const dirty = useMemo(() => {
    if (name !== (role?.name ?? '')) return true
    if (displayName !== (role?.displayName ?? '')) return true
    if (description !== (role?.description ?? '')) return true
    if (selected.size !== initialSelected.size) return true
    for (const id of selected) if (!initialSelected.has(id)) return true
    return false
  }, [role, name, displayName, description, selected, initialSelected])

  // Sombra de la barra fija solo cuando está pegada (el sentinel sale del viewport).
  const barSentinelRef = useRef<HTMLDivElement | null>(null)
  const [stuck, setStuck] = useState(false)
  const [searchFocused, setSearchFocused] = useState(false)
  useEffect(() => {
    const el = barSentinelRef.current
    if (!el) return
    const obs = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting), { threshold: 0 })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  // Carga el catálogo de claims al montar.
  useEffect(() => {
    let cancelled = false
    setLoadingCatalog(true)
    setCatalogError(null)
    getClaimsCatalog().then((res) => {
      if (cancelled) return
      if (res.success) setDepartments(res.value)
      else setCatalogError(res.error.message)
      setLoadingCatalog(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  /**
   * Árbol del editor con la forma del sidebar: Sección → Pantalla → Subdepartamento.
   * Con backend nuevo agrupa por moduleKey ('<id>' = pantalla, '<id>/<slug>' = sub); los
   * departamentos sin moduleKey (claims sembrados fuera del menú) van a la sección "Otros". Con backend viejo
   * (sin moduleKey) cae al agrupado anterior por nombre de departamento.
   */
  const nodes = useMemo<ModuleNode[]>(() => {
    if (scopedDepartments.length === 0) return []
    const keyed = scopedDepartments.some((d) => !!d.moduleKey)
    const byKey = new Map<string, ModuleNode>()
    const seenClaims = new Set<number>()

    const nodeFor = (key: string, fallbackLabel: string, unplaced = false): ModuleNode => {
      let n = byKey.get(key)
      if (!n) {
        n = {
          key,
          label: LABEL_BY_KEY.get(key) ?? fallbackLabel,
          section: unplaced
            ? UNPLACED_SECTION
            : (SECTION_BY_KEY.get(key) ?? SECTION_BY_MODULE.get(fallbackLabel) ?? 'OTROS'),
          order: unplaced ? 1000 : (ORDER_BY_KEY.get(key) ?? MODULE_ORDER.get(fallbackLabel) ?? 800),
          groups: [],
          unplaced,
        }
        byKey.set(key, n)
      }
      return n
    }
    const groupFor = (n: ModuleNode, key: string, label: string | null, sortOrder: number): ModuleGroup => {
      let g = n.groups.find((x) => x.key === key)
      if (!g) {
        g = { key, label, sortOrder, claims: [] }
        n.groups.push(g)
      }
      return g
    }

    for (const dep of scopedDepartments) {
      const claims = dep.claims.filter((c) => (seenClaims.has(c.id) ? false : (seenClaims.add(c.id), true)))
      if (claims.length === 0) continue
      if (!keyed) {
        groupFor(nodeFor(dep.departmentName, dep.departmentName), '', null, -1).claims.push(...claims)
        continue
      }
      if (!dep.moduleKey) {
        const n = nodeFor(UNPLACED_KEY, 'Otros', true)
        groupFor(n, `dep:${dep.departmentId}`, dep.departmentName, 0).claims.push(...claims)
        continue
      }
      const slash = dep.moduleKey.indexOf('/')
      const screenKey = slash < 0 ? dep.moduleKey : dep.moduleKey.slice(0, slash)
      const n = nodeFor(screenKey, dep.departmentName)
      const g =
        slash < 0
          ? groupFor(n, '', null, -1)
          : groupFor(n, dep.moduleKey, dep.departmentName, dep.sortOrder ?? 99)
      g.claims.push(...claims)
    }

    // Módulos del sidebar sin permisos todavía: se muestran deshabilitados para
    // que el administrador vea el mapa completo del backoffice. Excepción: un
    // módulo cuyos permisos YA existen en el catálogo (administrados desde otra
    // pantalla, p. ej. Regularizaciones abre con el claim de Centro de operaciones)
    // no lleva cuadro vacío — decir "sin permisos aún" ahí sería falso.
    const claimsEnCatalogo = new Set(scopedDepartments.flatMap((d) => d.claims.map((c) => c.claimValue)))
    for (const s of MASTER_NAV_SECTIONS) {
      for (const item of s.items) {
        const key = keyed ? item.id : item.label
        if (byKey.has(key)) continue
        const suyos = MODULE_CLAIMS[item.id] ?? []
        if (suyos.length > 0 && suyos.some((v) => claimsEnCatalogo.has(v))) continue
        nodeFor(key, item.label)
      }
    }

    // Orden del sidebar (independiente del orden en que responda el API); dentro de cada
    // pantalla, primero los claims que la abren y luego los subdepartamentos por SortOrder.
    const list = Array.from(byKey.values())
    for (const n of list) {
      n.groups.sort((a, b) => a.sortOrder - b.sortOrder || (a.label ?? '').localeCompare(b.label ?? ''))
    }
    return list.sort((a, b) => a.order - b.order)
  }, [scopedDepartments])

  const totalClaims = useMemo(() => nodes.reduce((n, d) => n + nodeClaims(d).length, 0), [nodes])

  // claimCatalogId → claimValue del catálogo, para armar el body de PUT /roles.
  const claimValueById = useMemo(() => {
    const map = new Map<number, string | null>()
    for (const dep of departments) {
      for (const c of dep.claims) map.set(c.id, c.claimValue)
    }
    return map
  }, [departments])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return nodes
    const matches = (c: ClaimCatalogItemDto) =>
      claimKey(c).toLowerCase().includes(q) ||
      (c.description ?? '').toLowerCase().includes(q) ||
      claimLabel(claimKey(c), c.description).toLowerCase().includes(q)
    return nodes
      .map((n) => ({
        ...n,
        groups: n.groups
          .map((g) => ({
            ...g,
            // Buscar el nombre del subdepartamento trae todos sus permisos.
            claims: (g.label ?? '').toLowerCase().includes(q) ? g.claims : g.claims.filter(matches),
          }))
          .filter((g) => g.claims.length > 0),
      }))
      .filter((n) => n.groups.length > 0)
  }, [nodes, query])

  // Módulos agrupados por sección del sidebar (cada sección es colapsable).
  const sections = useMemo(() => {
    const list: { section: string; deps: ModuleNode[] }[] = []
    for (const dep of filtered) {
      const last = list[list.length - 1]
      if (last && last.section === dep.section) last.deps.push(dep)
      else list.push({ section: dep.section, deps: [dep] })
    }
    return list
  }, [filtered])

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  /** "Todos"/"Quitar" de una pantalla completa o de un solo subdepartamento. */
  function toggleClaims(claims: ClaimCatalogItemDto[]) {
    // Los que no se pueden otorgar no entran en "Todos"; "Quitar" sí los quita.
    const ids = claims.filter((c) => c.grantable !== false || selected.has(c.id)).map((c) => c.id)
    const allOn = ids.every((id) => selected.has(id))
    setSelected((prev) => {
      const next = new Set(prev)
      if (allOn) ids.forEach((id) => next.delete(id))
      else ids.forEach((id) => next.add(id))
      return next
    })
  }

  function toggleCollapse(name: string) {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  const sectionNames = useMemo(() => Array.from(new Set(nodes.map((d) => d.section))), [nodes])

  // Al abrir el editor todo inicia contraído (una sola vez, cuando llega el catálogo);
  // el buscador sigue expandiendo automáticamente mientras hay texto.
  const collapseInitialized = useRef(false)
  useEffect(() => {
    if (collapseInitialized.current || nodes.length === 0) return
    collapseInitialized.current = true
    setCollapsed(new Set(nodes.map((d) => d.key)))
    setCollapsedSections(new Set(sectionNames))
  }, [nodes, sectionNames])

  const allCollapsed =
    (nodes.length > 0 && nodes.every((d) => collapsed.has(d.key))) ||
    (sectionNames.length > 0 && sectionNames.every((s) => collapsedSections.has(s)))

  function toggleCollapseAll() {
    if (allCollapsed) {
      setCollapsed(new Set())
      setCollapsedSections(new Set())
    } else {
      setCollapsed(new Set(nodes.map((d) => d.key)))
      setCollapsedSections(new Set(sectionNames))
    }
  }

  function toggleSection(name: string) {
    setCollapsedSections((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  function selectAll() {
    setSelected(new Set(nodes.flatMap((d) => nodeClaims(d).map((c) => c.id))))
  }

  function clearAll() {
    setSelected(new Set())
  }

  async function handleSave() {
    if (!name.trim()) {
      setSaveError('El nombre del rol es obligatorio.')
      return
    }
    setSaving(true)
    setSaveError(null)
    const description_ = description.trim() || null
    const displayName_ = displayName.trim() || null
    const selectedIds = Array.from(selected)
    const res = editing
      ? await updateRole({
          roleId: role!.id,
          displayName: displayName_,
          description: description_,
          claims: selectedIds.map((id) => ({
            claimCatalogId: id,
            claimValue: claimValueById.get(id) ?? null,
          })),
        })
      : await createRole({
          name: name.trim(),
          displayName: displayName_,
          description: description_,
          claimCatalogIds: selectedIds,
          // El backend (CreateRoleCommand) lee `claims` por claimCatalogId; `claimCatalogIds` se conserva por compatibilidad.
          claims: selectedIds.map((id) => ({ claimCatalogId: id, claimValue: claimValueById.get(id) ?? null })),
          partnershipId: partnershipId || null,
        })
    setSaving(false)
    if (res.success) onSaved()
    else setSaveError(res.error.message)
  }

  return (
    <Card style={{ overflow: 'visible' }}>
      {/* Sentinel de 1px: cuando sale del viewport, la barra está pegada y gana sombra. */}
      <div ref={barSentinelRef} aria-hidden style={{ height: 1 }} />
      {/* Barra fija: título, buscador y guardado siempre visibles al hacer scroll.
          El Card lleva overflow visible (inline gana a la clase) para que el sticky funcione. */}
      <div
        className="sticky top-0 z-20 rounded-t-3xl border-b"
        style={{
          background: 'var(--card)',
          borderColor: 'var(--border)',
          boxShadow: stuck ? '0 10px 24px -14px rgba(34,17,88, 0.35)' : 'none',
          transition: 'box-shadow 200ms ease',
        }}
      >
        <div className="px-5 py-3.5 flex items-center gap-2.5 flex-wrap">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--brand-100)', color: 'var(--brand-700)' }}
          >
            <ShieldCheck size={20} />
          </div>
          <div className="min-w-0 mr-auto">
            <div className="text-[16px] font-extrabold tracking-tight truncate" style={DISPLAY}>
              {editing ? displayName.trim() || name || 'Editar rol' : 'Crear rol'}
            </div>
            <div className="text-[12px] font-semibold mt-0.5" style={{ color: 'var(--ink-500)' }}>
              {loadingCatalog ? 'Cargando permisos…' : `${selected.size} permisos activos de ${totalClaims || '—'}`}
            </div>
          </div>
          {!loadingCatalog && !catalogError && (
            <div className="relative w-full sm:w-[240px]">
              <Search
                size={14}
                style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-500)' }}
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                placeholder="Buscar permiso…"
                className="w-full pl-8 pr-8 py-2 rounded-xl text-[13px] outline-none"
                style={{
                  background: 'var(--input)',
                  border: `1px solid ${searchFocused ? 'var(--ring)' : 'var(--border)'}`,
                  boxShadow: searchFocused
                    ? '0 0 0 3px color-mix(in oklab, var(--ring) 22%, transparent)'
                    : 'none',
                  color: 'var(--foreground)',
                  transition: 'border-color 150ms ease, box-shadow 150ms ease',
                }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center"
                  style={{ background: 'var(--ink-50)', color: 'var(--ink-700)' }}
                  aria-label="Limpiar búsqueda"
                >
                  <X size={11} />
                </button>
              )}
            </div>
          )}
          <div className="flex items-center gap-2 flex-shrink-0">
            <Btn kind="ghost" size="sm" onClick={onCancel} disabled={saving}>
              Cancelar
            </Btn>
            <Btn kind="brand" size="sm" onClick={handleSave} disabled={saving || loadingCatalog}>
              {saving ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> Guardando…
                </>
              ) : (
                <>
                  <Check size={15} /> {editing ? 'Guardar cambios' : 'Crear rol'}
                </>
              )}
            </Btn>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Cerrar"
              className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition hover:opacity-80"
              style={{ background: 'var(--ink-50)', color: 'var(--ink-700)', border: '1px solid var(--border)' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>
        {/* Avisos pegados a la barra: cambios sin guardar / error al guardar.
            Entran y salen con el mismo colapso animado de los módulos (grid 0fr/1fr)
            para no empujar el contenido de golpe. */}
        <div
          className="grid role-collapse"
          style={{ gridTemplateRows: dirty && !saving && !saveError ? '1fr' : '0fr' }}
        >
          <div className="overflow-hidden min-h-0">
            <div
              className="px-5 py-2 flex items-center gap-2 text-[12.5px] font-semibold border-t"
              style={{ background: 'var(--amber-soft)', color: 'var(--violet-ink)', borderColor: 'var(--border)' }}
            >
              <AlertCircle size={14} className="flex-shrink-0" />
              <span>
                Hay cambios sin guardar. Al pulsar {editing ? '“Guardar cambios”' : '“Crear rol”'}, los usuarios del
                rol los verán cuando vuelvan a iniciar sesión.
              </span>
            </div>
          </div>
        </div>
        <div className="grid role-collapse" style={{ gridTemplateRows: saveError ? '1fr' : '0fr' }}>
          <div className="overflow-hidden min-h-0">
            <div
              className="px-5 py-2 flex items-center gap-2 text-[12.5px] font-semibold border-t"
              style={{ background: 'var(--coral-soft)', color: 'var(--violet-ink)', borderColor: 'var(--border)' }}
            >
              <AlertCircle size={14} className="flex-shrink-0" />
              <span className="truncate">{saveError}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="px-5 py-5 flex flex-col gap-5">
        {/* Perfil Empresa (paso 12b): rol propio de una alianza → solo permisos Empresa.* y nombre con prefijo. */}
        {!editing && (
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-bold uppercase tracking-wide" style={{ color: 'var(--ink-500)' }}>
              Alianza (opcional) · rol propio de una empresa
            </span>
            <select
              value={partnershipId}
              onChange={(e) => setPartnershipId(e.target.value ? Number(e.target.value) : '')}
              className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none"
              style={{ background: 'var(--input)', border: '1px solid var(--border)', color: 'var(--foreground)' }}
            >
              <option value="">Rol global de Contabilízate</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>{p.name} · {p.code}</option>
              ))}
            </select>
            {partnershipId && (
              <span className="text-[11.5px]" style={{ color: 'var(--ink-400)' }}>
                Solo verás permisos Empresa.*; el nombre técnico quedará como Empresa.&lt;código&gt;.&lt;nombre&gt; y solo lo podrá asignar esa alianza.
              </span>
            )}
          </label>
        )}
        {editing && role?.partnershipName && (
          <div className="text-[12.5px]" style={{ color: 'var(--ink-500)' }}>Rol propio de la empresa <b>{role.partnershipName}</b>: solo permisos Empresa.*.</div>
        )}

        {/* Datos básicos */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-bold uppercase tracking-wide" style={{ color: 'var(--ink-500)' }}>
              {partnershipId ? 'Nombre (sin espacios)' : 'Nombre técnico (inglés)'}
            </span>
            <Field value={name} onChange={setName} placeholder={partnershipId ? 'Ej. Nomina' : 'Ej. Accounter'} disabled={role?.isSystem || editing} mono />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-bold uppercase tracking-wide" style={{ color: 'var(--ink-500)' }}>
              Nombre para mostrar (español)
            </span>
            <Field value={displayName} onChange={setDisplayName} placeholder="Ej. Contador" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-bold uppercase tracking-wide" style={{ color: 'var(--ink-500)' }}>
              Descripción
            </span>
            <Field value={description} onChange={setDescription} placeholder="Breve descripción del rol" />
          </label>
        </div>

        {role?.isSystem && (
          <div
            className="flex items-center gap-2 text-[12.5px] font-semibold px-3.5 py-2.5 rounded-xl"
            style={{ background: 'var(--amber-soft)', color: 'var(--violet-ink)' }}
          >
            <Lock size={15} /> Rol del sistema: el nombre no se puede modificar.
          </div>
        )}

        {/* Permisos */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-[13px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
              Permisos
            </div>
            <div className="flex items-center gap-2">
              {!loadingCatalog && !catalogError && (
                <>
                  <button
                    type="button"
                    onClick={toggleCollapseAll}
                    disabled={!!query.trim()}
                    title={query.trim() ? 'Con búsqueda activa los grupos permanecen abiertos' : undefined}
                    className="text-[12px] font-bold px-2.5 py-1.5 rounded-lg transition hover:opacity-80 active:scale-[0.98] disabled:opacity-40 flex items-center gap-1.5"
                    style={{ background: 'var(--ink-50)', color: 'var(--ink-700)', border: '1px solid var(--border)' }}
                  >
                    {allCollapsed ? <ChevronsUpDown size={13} /> : <ChevronsDownUp size={13} />}
                    {allCollapsed ? 'Expandir todo' : 'Contraer todo'}
                  </button>
                  <button
                    type="button"
                    onClick={selectAll}
                    className="text-[12px] font-bold px-2.5 py-1.5 rounded-lg transition hover:opacity-80"
                    style={{ background: 'var(--ink-50)', color: 'var(--ink-700)', border: '1px solid var(--border)' }}
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={clearAll}
                    className="text-[12px] font-bold px-2.5 py-1.5 rounded-lg transition hover:opacity-80 disabled:opacity-40"
                    disabled={selected.size === 0}
                    style={{ background: 'var(--ink-50)', color: 'var(--ink-700)', border: '1px solid var(--border)' }}
                  >
                    Limpiar
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Cards por departamento */}
          {catalogError ? (
            <div
              className="flex flex-col items-center gap-2 text-center px-4 py-8 rounded-xl"
              style={{ background: 'var(--coral-soft)', border: '1px solid var(--border)' }}
            >
              <AlertCircle size={22} style={{ color: 'var(--violet-ink)' }} />
              <div className="text-[13px] font-semibold" style={{ color: 'var(--ink-900)' }}>
                No se pudo cargar el catálogo de permisos
              </div>
              <div className="text-[12px]" style={{ color: 'var(--ink-500)' }}>
                {catalogError}
              </div>
            </div>
          ) : loadingCatalog ? (
            <div
              className="flex items-center justify-center gap-2 py-10 rounded-xl"
              style={{ border: '1px solid var(--border)', color: 'var(--ink-500)' }}
            >
              <Loader2 size={16} className="animate-spin" /> Cargando permisos…
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {sections.map(({ section, deps }, secIdx) => {
                const isSecCollapsed = collapsedSections.has(section) && !query
                const secClaims = deps.reduce((n, d) => n + nodeClaims(d).length, 0)
                const secOn = deps.reduce(
                  (n, d) => n + nodeClaims(d).filter((c) => selected.has(c.id)).length,
                  0,
                )
                const hue = SECTION_HUES[secIdx % SECTION_HUES.length]
                return (
                  <Fragment key={section}>
                  {/* Encabezado de sección: acento de marca + divisoria hasta el contador,
                      para que el bloque no se pierda entre las cards de módulos. */}
                  <div className="flex items-center gap-2.5 mt-3 first:mt-0">
                  <button
                    type="button"
                    onClick={() => toggleSection(section)}
                    aria-expanded={!isSecCollapsed}
                    className="flex items-center gap-2 px-1.5 py-1 w-fit text-left cursor-pointer rounded-lg active:scale-[0.98] role-collapse-toggle"
                  >
                    <span
                      className="w-[3px] h-[14px] rounded-full flex-shrink-0"
                      style={{
                        background: hue.bar,
                        opacity: secOn > 0 ? 1 : 0.45,
                        transition: 'opacity 150ms ease',
                      }}
                    />
                    <span
                      className="text-[12px] font-extrabold uppercase tracking-[0.1em]"
                      style={{ color: 'var(--ink-900)' }}
                    >
                      {section}
                    </span>
                    <span className="text-[10.5px] font-bold" style={{ color: 'var(--ink-400)' }}>
                      {deps.length} {deps.length === 1 ? 'módulo' : 'módulos'}
                    </span>
                    <ChevronDown
                      size={13}
                      className="flex-shrink-0"
                      style={{
                        color: 'var(--ink-500)',
                        transform: isSecCollapsed ? 'rotate(-90deg)' : 'none',
                        transition: 'transform 220ms cubic-bezier(0.23, 1, 0.32, 1)',
                      }}
                    />
                  </button>
                  <span
                    className="ml-auto text-[10.5px] font-extrabold tracking-wide flex-shrink-0 px-1.5 py-0.5 rounded-full"
                    style={{
                      color: secOn > 0 ? 'var(--ink-900)' : 'var(--ink-500)',
                      background: secOn > 0 ? hue.soft : 'var(--ink-50)',
                      border: '1px solid var(--border)',
                      transition: 'background-color 150ms ease, color 150ms ease',
                    }}
                  >
                    {secOn} / {secClaims} activos
                  </span>
                  </div>
                  <div
                    className="grid role-collapse"
                    style={{ gridTemplateRows: isSecCollapsed ? '0fr' : '1fr' }}
                  >
                  <div className="overflow-hidden min-h-0" inert={isSecCollapsed || undefined}>
                  <div
                    className="flex flex-col gap-3 role-collapse-inner"
                    style={{
                      opacity: isSecCollapsed ? 0 : 1,
                      transform: isSecCollapsed ? 'translateY(-6px)' : 'none',
                    }}
                  >
                  {deps.map((dep) => {
                    const claims = nodeClaims(dep)
                    const ids = claims.map((c) => c.id)
                    const on = ids.filter((id) => selected.has(id)).length
                    const allOn = on === ids.length && ids.length > 0
                    const isCollapsed = collapsed.has(dep.key) && !query
                    // Encabezado por bloque solo cuando la pantalla tiene subdepartamentos (o es
                    // la tarjeta de "sin ubicar", donde cada bloque es un departamento legacy).
                    const showGroupHeaders = dep.groups.length > 1 || dep.groups.some((g) => g.label !== null)
                    const isDrawer = DRAWERS.some((d) => d.key === dep.key)

                    // Módulo del sidebar sin permisos configurables todavía
                    if (ids.length === 0) {
                      return (
                        <div
                          key={dep.key}
                          className="rounded-2xl px-3.5 py-2.5 flex items-center gap-2 flex-wrap"
                          style={{ border: '1px dashed var(--border-strong)', opacity: 0.7 }}
                        >
                          <span className="text-[12.5px] font-extrabold" style={{ color: 'var(--ink-500)' }}>
                            {dep.label}
                          </span>
                          <span
                            className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-full"
                            style={{ background: 'var(--amber-soft)', color: 'var(--violet-ink)' }}
                          >
                            Sin permisos aún
                          </span>
                          <span className="text-[11.5px]" style={{ color: 'var(--ink-400)' }}>
                            Cuando este módulo tenga permisos configurables, aparecerán aquí.
                          </span>
                        </div>
                      )
                    }
                    return (
                  <div
                    key={dep.key}
                    className="rounded-2xl overflow-hidden"
                    style={{ border: '1px solid var(--border)' }}
                  >
                    {/* Header de la pantalla */}
                    <div className="flex items-center gap-2 px-3.5 py-2.5" style={{ background: 'var(--muted)' }}>
                      <button
                        type="button"
                        onClick={() => toggleCollapse(dep.key)}
                        aria-expanded={!isCollapsed}
                        className="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer rounded-lg -mx-1 px-1 py-0.5 active:scale-[0.99] role-collapse-toggle"
                      >
                        <ChevronDown
                          size={15}
                          className="flex-shrink-0"
                          style={{
                            color: 'var(--ink-500)',
                            transform: isCollapsed ? 'rotate(-90deg)' : 'none',
                            transition: 'transform 220ms cubic-bezier(0.23, 1, 0.32, 1)',
                          }}
                        />
                        <span className="text-[12.5px] font-extrabold truncate" style={{ color: 'var(--ink-900)' }}>
                          {dep.label}
                        </span>
                        <span
                          className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
                          style={{
                            background: allOn ? 'var(--brand-100)' : 'var(--card)',
                            color: allOn ? 'var(--brand-900)' : 'var(--ink-500)',
                            border: '1px solid var(--border)',
                            transition: 'background-color 150ms ease, color 150ms ease',
                          }}
                        >
                          {on}/{ids.length}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleClaims(claims)}
                        className="text-[11.5px] font-bold px-2 py-1 rounded-lg transition hover:opacity-80 flex-shrink-0"
                        style={{ color: 'var(--brand-700)' }}
                      >
                        {allOn ? 'Quitar' : 'Todos'}
                      </button>
                    </div>

                    {/* Claims — colapsable con grid-rows 0fr/1fr (mismo patrón que el
                        sidebar): siempre montado, la fila colapsa y el contenido hace
                        fade + leve translate. Solo anima grid-rows/opacity/transform. */}
                    <div
                      className="grid role-collapse"
                      style={{ gridTemplateRows: isCollapsed ? '0fr' : '1fr', background: 'var(--card)' }}
                    >
                      {/* inert: los checkboxes colapsados salen del orden de tabulación */}
                      <div className="overflow-hidden min-h-0" inert={isCollapsed || undefined}>
                      <div
                        className="p-2 grid gap-1 role-collapse-inner"
                        style={{
                          gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                          opacity: isCollapsed ? 0 : 1,
                          transform: isCollapsed ? 'translateY(-6px)' : 'none',
                        }}
                        aria-hidden={isCollapsed}
                      >
                        {dep.unplaced && (
                          <div
                            className="text-[11.5px] px-1.5 pt-1 pb-1.5"
                            style={{ color: 'var(--ink-500)', gridColumn: '1 / -1' }}
                          >
                            Permisos que no pertenecen a ninguna pantalla del menú. Lo ideal es moverlos a su
                            pantalla o subdepartamento (docs/permisos-y-departamentos.md del backend).
                          </div>
                        )}
                        {dep.groups.map((g) => {
                          const gOn = g.claims.filter((c) => selected.has(c.id)).length
                          const gAllOn = gOn === g.claims.length
                          return (
                          <Fragment key={`${dep.key}-${g.key}`}>
                            {showGroupHeaders && (
                              <div
                                className="flex items-center gap-1.5 px-1.5 pt-2"
                                style={{ gridColumn: '1 / -1' }}
                              >
                                {/* Punto de color: sky = abre la pantalla, violet = subdepartamento */}
                                <span
                                  className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                                  style={{ background: g.label === null ? 'var(--sky)' : 'var(--violet)' }}
                                />
                                <span
                                  className="text-[10.5px] font-extrabold uppercase tracking-[0.08em]"
                                  style={{ color: 'var(--ink-700)' }}
                                >
                                  {g.label ?? (isDrawer ? 'Generales' : 'Abre la pantalla')}
                                </span>
                                <span className="text-[10.5px] font-bold" style={{ color: 'var(--ink-400)' }}>
                                  {gOn}/{g.claims.length}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleClaims(g.claims)}
                                  className="ml-auto text-[11px] font-bold px-1.5 py-0.5 rounded-md transition hover:opacity-80"
                                  style={{ color: 'var(--brand-700)' }}
                                >
                                  {gAllOn ? 'Quitar' : 'Todos'}
                                </button>
                              </div>
                            )}
                            {g.claims.map((c) => {
                              const active = selected.has(c.id)
                              const action = isActionClaim(claimKey(c))
                              const locked = c.grantable === false && !active
                              return (
                                <button
                                  key={`${dep.key}-${c.id}`}
                                  type="button"
                                  onClick={() => toggle(c.id)}
                                  disabled={locked}
                                  role="switch"
                                  aria-checked={active}
                                  title={locked ? 'Este permiso solo se otorga directamente en la base de datos' : claimKey(c)}
                                  className="rounded-xl px-3 py-2.5 flex items-center gap-3 text-left cursor-pointer active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
                                  style={{
                                    // Card activa en verde suave (pedido explícito): el fondo
                                    // refuerza al switch; el borde va mezclado para no saturar.
                                    background: active ? 'var(--hero-brand-soft)' : 'transparent',
                                    border: `1px solid ${active ? 'color-mix(in oklab, var(--brand-500) 45%, var(--border))' : 'var(--border)'}`,
                                    transition: 'background-color 150ms ease, border-color 150ms ease, transform 120ms cubic-bezier(0.23, 1, 0.32, 1)',
                                  }}
                                  onMouseEnter={(e) => { if (!active) e.currentTarget.style.backgroundColor = 'color-mix(in oklab, var(--ink-500) 7%, transparent)' }}
                                  onMouseLeave={(e) => { if (!active) e.currentTarget.style.backgroundColor = 'transparent' }}
                                >
                                  <span className="min-w-0 flex-1">
                                    <span
                                      className="block text-[12.5px] font-semibold leading-tight"
                                      style={{ color: 'var(--ink-900)' }}
                                    >
                                      {claimLabel(claimKey(c), c.description)}
                                    </span>
                                    <span className="flex items-center gap-1.5 mt-0.5 min-w-0">
                                      {/* Qué se puede VER (consulta) vs qué se puede HACER (acción) */}
                                      <span
                                        className="text-[9.5px] font-extrabold uppercase tracking-[0.06em] px-1 rounded flex-shrink-0"
                                        style={{
                                          background: action ? 'var(--coral-soft)' : 'var(--sky-soft)',
                                          color: 'var(--ink-700)',
                                        }}
                                      >
                                        {action ? 'Acción' : 'Consulta'}
                                      </span>
                                      <span
                                        className="block text-[10px] font-mono truncate"
                                        style={{ color: 'var(--ink-400)' }}
                                      >
                                        {claimKey(c)}
                                      </span>
                                    </span>
                                  </span>
                                  {/* Switch (palanca) — solo anima background y transform */}
                                  <span
                                    className="w-9 h-[22px] rounded-full flex-shrink-0 relative role-switch"
                                    style={{ background: active ? 'var(--brand-500)' : 'var(--border-strong)' }}
                                  >
                                    <span
                                      className="absolute w-4 h-4 rounded-full role-switch-knob"
                                      style={{
                                        top: 3,
                                        left: 3,
                                        background: '#fff',
                                        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.25)',
                                        transform: active ? 'translateX(14px)' : 'none',
                                      }}
                                    />
                                  </span>
                                </button>
                              )
                            })}
                          </Fragment>
                          )
                        })}
                      </div>
                      </div>
                    </div>
                  </div>
                    )
                  })}
                  </div>
                  </div>
                  </div>
                  </Fragment>
                )
              })}
              {filtered.length === 0 && (
                <div
                  className="px-4 py-8 text-center text-[13px] rounded-xl"
                  style={{ border: '1px solid var(--border)', color: 'var(--ink-500)' }}
                >
                  {query ? 'Sin permisos que coincidan con la búsqueda.' : 'No hay permisos en el catálogo.'}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <style>{`
        .role-collapse {
          transition: grid-template-rows 280ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        .role-collapse-inner {
          transition:
            opacity 200ms ease,
            transform 280ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        .role-collapse-toggle {
          transition: background-color 150ms ease, transform 120ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        .role-collapse-toggle:hover {
          background-color: color-mix(in oklab, var(--ink-500) 8%, transparent);
        }
        .role-switch {
          transition: background-color 180ms ease;
        }
        .role-switch-knob {
          transition: transform 200ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        @media (prefers-reduced-motion: reduce) {
          .role-collapse,
          .role-collapse-inner,
          .role-collapse-toggle,
          .role-switch,
          .role-switch-knob {
            transition: none;
          }
        }
      `}</style>
    </Card>
  )
}
