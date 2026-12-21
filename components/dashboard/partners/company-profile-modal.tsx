'use client'

import { AlertCircle, Building2, Check, Loader2, Save, UserPlus, Users } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { getDiscountCodeLookups } from '@/features/discountCodes/actions/getDiscountCodes.action'
import { createCompanyAdmin } from '@/features/partners/actions/createCompanyAdmin.action'
import {
  getPartnerScopeCatalog,
  getPartnershipScopes,
  setPartnershipScopes,
} from '@/features/partnership/actions/partnerScopesAdmin.action'
import type { PartnerScope } from '@/features/partnership/types'
import { getCompanyProfile } from '@/features/partners/actions/getCompanyProfile.action'
import { saveCompanyAnnualPlan, saveCompanyPrices, saveCompanyProfile } from '@/features/partners/actions/saveCompanyProfile.action'
import { COMPANY_PRODUCT_LABEL, COMPANY_SALES_MODE_LABEL, type CompanyBillingMode, type CompanyEmployeeSalesMode, type CompanyPriceInput, type CompanyProduct, type CompanyProfile, type Partner } from '@/features/partners/types'
import { getRolesList } from '@/features/roles/actions/getRolesList.action'
import { MONO } from '../constants'
import { Modal } from '../modal'
import { PreciosPactadosTab } from './precios-pactados-tab'
import { SignupCodeCard } from './signup-code-card'
import { Badge, Tabs } from '../ui'

interface Props {
  open: boolean
  partner: Partner | null
  onClose: () => void
}

const TABS = ['Datos de la empresa', 'Precios pactados', 'Declaraciones anuales', 'Administradores', 'API para aliados']

const inputStyle = {
  background: 'var(--input)',
  border: '1px solid var(--border)',
  color: 'var(--foreground)',
} as const

const mxn = (n: number) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })


/**
 * Perfil de empresa de una alianza (spec-perfil-empresa §5.1): lo que la alianza no tiene (datos
 * fiscales, cobro, topes, modo de lotes), sus precios pactados por plan y sus administradores
 * delegados (rol AdminPartnership ligado a la alianza). Claim Backoffice.ManageEmpresas.
 */
export function CompanyProfileModal({ open, partner, onClose }: Props) {
  const [tab, setTab] = useState(0)
  const [profile, setProfile] = useState<CompanyProfile | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Id del último partner pedido: si el usuario abre otro partner antes de que llegue la respuesta
  // anterior, esa respuesta se descarta (si no, el modal mostraba y GUARDABA el perfil de otra empresa).
  const requestedIdRef = useRef<number | null>(null)

  const load = async (id: number) => {
    requestedIdRef.current = id
    setLoading(true)
    setLoadError(null)
    try {
      const res = await getCompanyProfile(id)
      if (requestedIdRef.current !== id) return
      if (!res.success) {
        setLoadError(res.error.message)
      } else if (res.value.partnershipId !== id) {
        setLoadError('El perfil recibido no corresponde a esta alianza. Cierra y vuelve a abrir.')
      } else {
        setProfile(res.value)
      }
    } catch (e) {
      if (requestedIdRef.current !== id) return
      // Acción de servidor sin respuesta (cliente viejo tras reiniciar el dev server, etc.).
      console.error('[CompanyProfileModal] getCompanyProfile falló:', e)
      setLoadError('No pudimos cargar el perfil. Recarga la página e inténtalo de nuevo.')
    } finally {
      if (requestedIdRef.current === id) setLoading(false)
    }
  }

  useEffect(() => {
    if (!open || !partner) return
    setTab(0)
    setProfile(null)
    void load(partner.id)
  }, [open, partner])

  if (!open || !partner) return null

  return (
    <Modal isOpen onClose={onClose} title={`Perfil de empresa — ${partner.name}`} maxWidth={760}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <Tabs items={TABS} active={tab} onChange={setTab} />
          {profile && (
            <span className="text-[12px]" style={{ color: 'var(--ink-500)' }}>
              <code style={{ ...MONO, fontSize: 12 }}>{profile.partnershipCode}</code>
              {' · '}
              {profile.linkedUsersCount} {profile.linkedUsersCount === 1 ? 'usuario ligado' : 'usuarios ligados'}
              {profile.hasProfile ? '' : ' · aún no opera como empresa'}
            </span>
          )}
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center gap-2" style={{ color: 'var(--ink-500)' }}>
            <Loader2 size={18} className="animate-spin" /> Cargando perfil…
          </div>
        ) : loadError || !profile ? (
          <div className="py-8 flex items-center gap-2 text-[13px]" style={{ color: 'var(--violet-ink)' }}>
            <AlertCircle size={15} /> {loadError ?? 'No se pudo cargar el perfil.'}
          </div>
        ) : tab === 0 ? (
          <DatosTab profile={profile} onSaved={() => void load(partner.id)} />
        ) : tab === 1 ? (
          <PreciosPactadosTab profile={profile} onSaved={() => void load(partner.id)} />
        ) : tab === 2 ? (
          <PlanAnualTab profile={profile} onSaved={() => void load(partner.id)} />
        ) : tab === 3 ? (
          <AdminsTab profile={profile} onSaved={() => void load(partner.id)} />
        ) : (
          <ApiScopesTab partnershipId={profile.partnershipId} />
        )}
      </div>
    </Modal>
  )
}

/* ============================= Datos ============================= */
function DatosTab({ profile, onSaved }: { profile: CompanyProfile; onSaved: () => void }) {
  const [rfc, setRfc] = useState(profile.rfc ?? '')
  const [legalName, setLegalName] = useState(profile.legalName ?? '')
  const [billingEmail, setBillingEmail] = useState(profile.billingEmail ?? '')
  const [stripeCustomerId, setStripeCustomerId] = useState(profile.stripeCustomerId ?? '')
  const [billingMode, setBillingMode] = useState<CompanyBillingMode>(profile.billingMode ?? 1)
  const [maxActivations, setMaxActivations] = useState(profile.maxActivationsPerMonth?.toString() ?? '')
  const [budget, setBudget] = useState(profile.monthlyBudgetMxn?.toString() ?? '')
  const [autoApprove, setAutoApprove] = useState(profile.autoApproveBatches)
  const [blockDays, setBlockDays] = useState(String(profile.blockOnOverdueDays ?? 15))
  const [executiveUserId, setExecutiveUserId] = useState(profile.accountExecutiveUserId ?? '')
  const [hasSso, setHasSso] = useState(profile.hasSso)
  const [isActive, setIsActive] = useState(profile.isActive)
  // Producto (spec-vista-empresarial-empleados §1): decide qué opciones del portal Mi empresa ve la empresa.
  const [product, setProduct] = useState<CompanyProduct>(profile.product ?? 1)
  // Modalidad de venta a empleados (decisión 2026-12-08): por empresa, no por persona.
  const [employeeSalesMode, setEmployeeSalesMode] = useState<CompanyEmployeeSalesMode>(profile.employeeSalesMode ?? 1)
  const [executives, setExecutives] = useState<{ userId: string; name: string }[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    void (async () => {
      const res = await getDiscountCodeLookups()
      if (res.success) setExecutives(res.value.sellers.map((s) => ({ userId: s.userId, name: s.name })))
    })()
  }, [])

  const canSubmit = rfc.trim().length >= 12 && legalName.trim().length >= 3 && billingEmail.includes('@')

  const submit = async () => {
    if (!canSubmit || saving) return
    setSaving(true)
    setError(null)
    setSaved(false)
    let res: Awaited<ReturnType<typeof saveCompanyProfile>>
    try {
      res = await saveCompanyProfile({
      partnershipId: profile.partnershipId,
      rfc: rfc.trim().toUpperCase(),
      legalName: legalName.trim(),
      billingEmail: billingEmail.trim(),
      stripeCustomerId: stripeCustomerId.trim() || null,
      billingMode,
      maxActivationsPerMonth: maxActivations.trim() === '' ? null : Number(maxActivations),
      monthlyBudgetMxn: budget.trim() === '' ? null : Number(budget),
      autoApproveBatches: autoApprove,
      blockOnOverdueDays: Number(blockDays) || 0,
      accountExecutiveUserId: executiveUserId || null,
      hasSso,
      isActive,
      product,
      employeeSalesMode,
      })
    } catch (e) {
      // Acción de servidor sin respuesta (cliente viejo tras recompilar, etc.): no dejar el botón girando.
      console.error('[CompanyProfileModal] saveCompanyProfile falló:', e)
      setSaving(false)
      setError('No pudimos guardar. Recarga la página e inténtalo de nuevo.')
      return
    }
    setSaving(false)
    if (!res.success) {
      setError(res.error.message)
      return
    }
    setSaved(true)
    onSaved()
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <Aviso tipo="error">{error}</Aviso>}
      {saved && <Aviso tipo="ok">Perfil guardado.</Aviso>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Campo label="RFC de la empresa">
          <input value={rfc} onChange={(e) => setRfc(e.target.value.toUpperCase())} placeholder="XXX010101XXX" maxLength={13} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={{ ...inputStyle, ...MONO }} />
        </Campo>
        <Campo label="Razón social">
          <input value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="Ej. Medikit, S.A. de C.V." className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={inputStyle} />
        </Campo>
        <Campo label="Correo de facturación">
          <input type="email" value={billingEmail} onChange={(e) => setBillingEmail(e.target.value)} placeholder="facturacion@empresa.com" className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={inputStyle} />
        </Campo>
        <Campo label="Modo de cobro">
          <select value={billingMode} onChange={(e) => setBillingMode(Number(e.target.value) as CompanyBillingMode)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none cursor-pointer" style={inputStyle}>
            <option value={1}>Stripe (factura con IVA a la empresa)</option>
            <option value={2}>Transferencia (Finanzas marca el pago)</option>
          </select>
        </Campo>
        {billingMode === 1 && (
          <Campo label="Cliente de Stripe (cus_…)" ayuda="Opcional; se crea al emitir el primer estado de cuenta si va vacío.">
            <input value={stripeCustomerId} onChange={(e) => setStripeCustomerId(e.target.value)} placeholder="cus_…" className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={{ ...inputStyle, ...MONO }} />
          </Campo>
        )}
        <Campo label="Producto" ayuda="Decide qué ve la empresa en Mi empresa. Empleados = declaración anual de sueldos y salarios vía Godín.">
          <select value={product} onChange={(e) => setProduct(Number(e.target.value) as CompanyProduct)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none cursor-pointer" style={inputStyle}>
            {([1, 2, 3] as CompanyProduct[]).map((p) => (
              <option key={p} value={p}>{COMPANY_PRODUCT_LABEL[p]}</option>
            ))}
          </select>
        </Campo>
        {product !== 1 && (
          <Campo label="Modalidad de venta a empleados" ayuda="Empresa paga: cada invitado consume cupo. Cupón: no hay cupo, el empleado compra con el % de Precios pactados (lo absorbe Contabilízate). Mixta: cupo mientras haya y después cupón.">
            <select value={employeeSalesMode} onChange={(e) => setEmployeeSalesMode(Number(e.target.value) as CompanyEmployeeSalesMode)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none cursor-pointer" style={inputStyle}>
              {([1, 2, 3] as CompanyEmployeeSalesMode[]).map((m) => (
                <option key={m} value={m}>{COMPANY_SALES_MODE_LABEL[m]}</option>
              ))}
            </select>
          </Campo>
        )}
        <Campo label="Ejecutivo de cuenta" ayuda="Recibe los resúmenes de lotes y avisos del estado de cuenta.">
          <select value={executiveUserId} onChange={(e) => setExecutiveUserId(e.target.value)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none cursor-pointer" style={inputStyle}>
            <option value="">Sin ejecutivo de cuenta</option>
            {executives.map((ex) => (
              <option key={ex.userId} value={ex.userId}>{ex.name}</option>
            ))}
          </select>
        </Campo>
        <Campo label="Tope de activaciones por mes" ayuda="Vacío = sin tope.">
          <input type="number" min={0} value={maxActivations} onChange={(e) => setMaxActivations(e.target.value)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={inputStyle} />
        </Campo>
        <Campo label="Presupuesto mensual (MXN)" ayuda="Vacío = sin tope.">
          <input type="number" min={0} step="0.01" value={budget} onChange={(e) => setBudget(e.target.value)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={inputStyle} />
        </Campo>
        <Campo label="Días de vencido para bloquear lotes">
          <input type="number" min={0} value={blockDays} onChange={(e) => setBlockDays(e.target.value)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={inputStyle} />
        </Campo>
      </div>

      <div className="flex flex-col gap-2.5">
        <Check2 checked={hasSso} onChange={setHasSso} label="Las personas entran por inicio de sesión externo (SSO)" ayuda="Como Medikit: no necesitan invitación, aparecen al entrar desde la plataforma de la empresa." />
        <Check2 checked={autoApprove} onChange={setAutoApprove} label="Modo automático de lotes" ayuda="El lote diario se aprueba solo dentro de los topes. Recomendado: apagado hasta tener confianza con la empresa." />
        <Check2 checked={isActive} onChange={setIsActive} label="Empresa activa" />
      </div>

      <div className="flex justify-end pt-1">
        <button type="button" onClick={() => void submit()} disabled={!canSubmit || saving} className="px-5 py-2.5 rounded-full font-bold text-[13.5px] inline-flex items-center gap-2 transition hover:opacity-95 disabled:opacity-50 cursor-pointer" style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}>
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {profile.hasProfile ? 'Guardar cambios' : 'Activar como empresa'}
        </button>
      </div>
    </div>
  )
}

/* ============================= Precios ============================= */
function AdminsTab({ profile, onSaved }: { profile: CompanyProfile; onSaved: () => void }) {
  const [adding, setAdding] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [roleId, setRoleId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)

  // Rol AdminPartnership (el administrador empresarial): se busca por nombre técnico.
  useEffect(() => {
    void (async () => {
      const res = await getRolesList()
      if (!res.success) {
        setError('No pudimos leer el catálogo de roles (hace falta el permiso de ver roles).')
        return
      }
      const r = res.value.find((x) => x.name.trim().toLowerCase() === 'adminpartnership')
      setRoleId(r?.id ?? null)
      if (!r) setError('No existe el rol AdminPartnership en el catálogo.')
    })()
  }, [])

  const canSubmit = fullName.trim().length >= 3 && email.includes('@') && !!roleId

  const submit = async () => {
    if (!canSubmit || saving || !roleId) return
    setSaving(true)
    setError(null)
    setOkMsg(null)
    const res = await createCompanyAdmin({ partnershipId: profile.partnershipId, email, fullName, phone, roleId })
    setSaving(false)
    if (!res.success) {
      setError(res.error.message)
      return
    }
    setOkMsg(`Listo: ${email.trim()} recibirá un correo con su contraseña.`)
    setFullName('')
    setEmail('')
    setPhone('')
    setAdding(false)
    onSaved()
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[12.5px]" style={{ color: 'var(--ink-500)' }}>
        Administradores delegados de la empresa (rol Administrador empresarial). Entran con su propio usuario, ven solo su empresa y pueden dar de alta a más usuarios de la empresa.
      </p>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {okMsg && <Aviso tipo="ok">{okMsg}</Aviso>}

      {profile.admins.length === 0 ? (
        <div className="py-6 text-center flex flex-col items-center gap-2" style={{ color: 'var(--ink-500)' }}>
          <Users size={22} style={{ color: 'var(--ink-400)' }} />
          <span className="text-[13px]">Esta empresa aún no tiene administradores.</span>
        </div>
      ) : (
        <ul className="flex flex-col">
          {profile.admins.map((a) => (
            <li key={a.userId} className="py-2.5 flex items-center gap-3" style={{ borderBottom: '1px solid var(--border)' }}>
              <span className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-extrabold" style={{ background: 'var(--brand-100)', color: 'var(--brand-900)' }}>
                {(a.fullName || a.email).slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-semibold truncate" style={{ color: 'var(--ink-900)' }}>{a.fullName || a.email}</div>
                <div className="text-[12px] truncate" style={{ color: 'var(--ink-500)' }}>{a.email}</div>
              </div>
              <Badge kind={a.isActive ? 'brand' : 'default'}>{a.isActive ? 'Activo' : 'Inactivo'}</Badge>
            </li>
          ))}
        </ul>
      )}

      {!adding ? (
        <div>
          <button type="button" onClick={() => setAdding(true)} disabled={!roleId} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-bold cursor-pointer disabled:opacity-50" style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}>
            <UserPlus size={14} /> Agregar administrador
          </button>
        </div>
      ) : (
        <div className="p-4 rounded-xl flex flex-col gap-3" style={{ background: 'var(--ink-50)', border: '1px solid var(--border)' }}>
          <div className="text-[13px] font-bold flex items-center gap-2" style={{ color: 'var(--ink-900)' }}>
            <Building2 size={15} /> Nuevo administrador de {profile.partnershipName}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Campo label="Nombre completo">
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={inputStyle} />
            </Campo>
            <Campo label="Correo">
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={inputStyle} />
            </Campo>
            <Campo label="Teléfono (opcional)">
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={inputStyle} />
            </Campo>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAdding(false)} disabled={saving} className="px-4 py-2 rounded-full text-[13px] font-bold cursor-pointer" style={{ background: 'var(--card)', color: 'var(--foreground)', border: '1px solid var(--border)' }}>
              Cancelar
            </button>
            <button type="button" onClick={() => void submit()} disabled={!canSubmit || saving} className="px-4 py-2 rounded-full text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50" style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}>
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              Crear y enviar credenciales
            </button>
          </div>
        </div>
      )}

      <SignupCodeCard partnershipId={profile.partnershipId} partnershipName={profile.partnershipName} />
    </div>
  )
}

/* ============================= API para aliados ============================= */
/**
 * Scopes de la Partner API concedidos a la alianza. El administrador de la empresa solo puede repartir
 * estos entre sus API keys (Integraciones → API Keys); quitar uno lo quita también de sus llaves.
 */
function ApiScopesTab({ partnershipId }: { partnershipId: number }) {
  const [catalog, setCatalog] = useState<PartnerScope[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      setLoading(true)
      const [c, g] = await Promise.all([getPartnerScopeCatalog(), getPartnershipScopes(partnershipId)])
      if (c.success) setCatalog(c.value)
      else setError(c.error.message)
      if (g.success) setSelected(g.value.map((x) => x.code))
      else setError(g.error.message)
      setLoading(false)
    })()
  }, [partnershipId])

  const toggle = (code: string, on: boolean) =>
    setSelected((prev) => (on ? [...prev.filter((c) => c !== code), code] : prev.filter((c) => c !== code)))

  const save = async () => {
    setSaving(true)
    setError(null)
    setOkMsg(null)
    const res = await setPartnershipScopes(partnershipId, selected)
    setSaving(false)
    if (res.success) {
      setSelected(res.value.map((x) => x.code))
      setOkMsg('Permisos guardados. Las API keys de la empresa ya solo pueden usar estos.')
    } else {
      setError(res.error.message)
    }
  }

  if (loading)
    return (
      <div className="py-10 flex items-center justify-center gap-2" style={{ color: 'var(--ink-500)' }}>
        <Loader2 size={18} className="animate-spin" /> Cargando permisos…
      </div>
    )

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[12.5px]" style={{ color: 'var(--ink-500)' }}>
        Qué puede hacer esta empresa con la API para aliados. Su administrador reparte estos permisos entre sus API keys
        en Integraciones. Quitar uno lo retira también de las API keys que ya lo tenían.
      </p>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {okMsg && <Aviso tipo="ok">{okMsg}</Aviso>}
      <div className="flex flex-col gap-2.5">
        {catalog.map((s) => (
          <Check2
            key={s.code}
            checked={selected.includes(s.code)}
            onChange={(v) => toggle(s.code, v)}
            label={s.code}
            ayuda={s.description}
          />
        ))}
      </div>
      <div className="flex justify-end">
        <button type="button" onClick={() => void save()} disabled={saving} className="px-4 py-2 rounded-full text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50" style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}>
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Guardar permisos
        </button>
      </div>
    </div>
  )
}

/* ============================= piezas ============================= */
/* ============================= Declaraciones anuales (producto Empleados) ============================= */
function PlanAnualTab({ profile, onSaved }: { profile: CompanyProfile; onSaved: () => void }) {
  const currentYear = new Date().getFullYear()
  const [fiscalYear, setFiscalYear] = useState(String(currentYear))
  const [contracted, setContracted] = useState('')
  const [unitPrice, setUnitPrice] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [billingNote, setBillingNote] = useState<string | null>(null)

  const sinProducto = profile.product === 1
  const existing = profile.annualPlans.find((p) => String(p.fiscalYear) === fiscalYear)
  const canSubmit = !sinProducto && profile.hasProfile && Number(contracted) > 0 && Number(fiscalYear) >= 2020

  const submit = async () => {
    if (!canSubmit || saving) return
    setSaving(true)
    setError(null)
    setSaved(false)
    const res = await saveCompanyAnnualPlan({
      partnershipId: profile.partnershipId,
      fiscalYear: Number(fiscalYear),
      declarationsContracted: Number(contracted),
      unitPriceMxn: unitPrice.trim() === '' ? null : Number(unitPrice),
      expiresAt: expiresAt || null,
    })
    setSaving(false)
    if (!res.success) {
      setError(res.error.message)
      return
    }
    setSaved(true)
    setBillingNote(res.value.billingNote)
    setContracted('')
    onSaved()
  }

  return (
    <div className="flex flex-col gap-4">
      {sinProducto && <Aviso tipo="info">Esta empresa tiene el producto Contabilízate. Para contratar declaraciones anuales cambia el producto a Empleados o Ambos en "Datos de la empresa".</Aviso>}
      {!profile.hasProfile && <Aviso tipo="info">Primero guarda el perfil de la empresa.</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {saved && <Aviso tipo="ok">Plan anual guardado.{billingNote ? ` ${billingNote}` : ''}</Aviso>}

      <div className="text-[12.5px]" style={{ color: 'var(--ink-500)' }}>
        Una declaración anual por empleado y ejercicio. Cada empleado invitado consume una del cupo; el cupo de un ejercicio nunca baja de lo ya asignado.
      </div>

      {profile.annualPlans.length > 0 && (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
          <table className="w-full text-left text-[13px]" style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--ink-50)', color: 'var(--ink-500)' }}>
                <th className="px-3 py-2 font-bold text-[11.5px]">Ejercicio</th>
                <th className="px-3 py-2 font-bold text-[11.5px]">Contratadas</th>
                <th className="px-3 py-2 font-bold text-[11.5px]">Asignadas</th>
                <th className="px-3 py-2 font-bold text-[11.5px]">Disponibles</th>
                <th className="px-3 py-2 font-bold text-[11.5px]">Precio c/u</th>
                <th className="px-3 py-2 font-bold text-[11.5px]">Vence</th>
              </tr>
            </thead>
            <tbody>
              {profile.annualPlans.map((p) => (
                <tr key={p.id} style={{ borderTop: '1px solid var(--border)' }}>
                  <td className="px-3 py-2 font-bold">{p.fiscalYear}</td>
                  <td className="px-3 py-2">{p.declarationsContracted}</td>
                  <td className="px-3 py-2">{p.assigned}</td>
                  <td className="px-3 py-2">
                    <Badge kind={p.available === 0 ? 'coral' : p.available <= 30 ? 'amber' : 'brand'}>{p.available}</Badge>
                  </td>
                  <td className="px-3 py-2">{p.unitPriceMxn == null ? 'Lista' : mxn(p.unitPriceMxn)}</td>
                  <td className="px-3 py-2">{p.expiresAt ? p.expiresAt.slice(0, 10) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Campo label="Ejercicio" ayuda={existing ? `Ya hay ${existing.declarationsContracted} contratadas; al guardar se reemplaza el cupo.` : 'El ejercicio que se declara (2026 se presenta en abril de 2027).'}>
          <input type="number" min={2020} max={currentYear} value={fiscalYear} onChange={(e) => setFiscalYear(e.target.value)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={inputStyle} />
        </Campo>
        <Campo label="Declaraciones contratadas" ayuda={existing ? `Mínimo ${existing.assigned} (ya asignadas).` : undefined}>
          <input type="number" min={1} value={contracted} onChange={(e) => setContracted(e.target.value)} placeholder={existing ? String(existing.declarationsContracted) : '300'} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={inputStyle} />
        </Campo>
        <Campo label="Precio por declaración (MXN)" ayuda="Con precio, al guardar se emite el estado de cuenta por las declaraciones nuevas (Stripe manda la factura; por transferencia Finanzas marca el pago). Vacío = sin cobro en el sistema.">
          <input type="number" min={0} step="0.01" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={inputStyle} />
        </Campo>
        <Campo label="Vigencia" ayuda="Opcional.">
          <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none" style={inputStyle} />
        </Campo>
      </div>

      <div className="flex justify-end pt-1">
        <button type="button" onClick={() => void submit()} disabled={!canSubmit || saving} className="px-5 py-2.5 rounded-full font-bold text-[13.5px] inline-flex items-center gap-2 transition hover:opacity-95 disabled:opacity-50 cursor-pointer" style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}>
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {existing ? 'Actualizar cupo' : 'Contratar declaraciones'}
        </button>
      </div>
    </div>
  )
}

function Campo({ label, ayuda, children }: { label: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[12px] font-bold mb-1.5" style={{ color: 'var(--ink-700)' }}>{label}</label>
      {children}
      {ayuda && <div className="text-[11.5px] mt-1" style={{ color: 'var(--ink-400)' }}>{ayuda}</div>}
    </div>
  )
}

function Check2({ checked, onChange, label, ayuda }: { checked: boolean; onChange: (v: boolean) => void; label: string; ayuda?: string }) {
  return (
    <label className="flex items-start gap-2.5 cursor-pointer select-none">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4 mt-0.5 cursor-pointer" />
      <span className="text-[13px]" style={{ color: 'var(--ink-700)' }}>
        <b>{label}</b>
        {ayuda && <span className="block text-[12px]" style={{ color: 'var(--ink-400)' }}>{ayuda}</span>}
      </span>
    </label>
  )
}

function Aviso({ tipo, children }: { tipo: 'ok' | 'error' | 'info'; children: React.ReactNode }) {
  const estilo =
    tipo === 'ok'
      ? { background: 'var(--brand-50)', color: 'var(--brand-700)' }
      : tipo === 'error'
        ? { background: 'var(--danger-soft)', color: 'var(--danger-ink)' }
        : { background: 'var(--violet-soft)', color: 'var(--violet-ink)' }
  return (
    <div className="p-3 rounded-xl text-[13px]" style={estilo}>
      {children}
    </div>
  )
}
