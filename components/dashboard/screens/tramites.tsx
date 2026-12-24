'use client'

import { Calendar, FileText, Key, Loader2, MapPin, RefreshCcw, Stamp } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getAdditionalProcedures } from '@/features/account/actions/getAdditionalProcedures.action'
import { getPlans } from '@/features/account/actions/getPlans.action'
import {
  EMPTY_ADDITIONAL_PROCEDURES,
  EMPTY_PLANS_CATALOG,
  formatMXN,
  isSellableWithoutSatAccess,
  resolvePlanFeatures,
  type AdditionalProceduresCatalog,
  type Plan,
  type PlansCatalog,
} from '@/features/account/types'
import { getMyServices } from '@/features/servicios/actions/misServicios.action'
import { MY_SERVICE_STATUS, type MyServices } from '@/features/servicios/types'
import { useHasRfc, useRfcStore } from '@/features/taxpayers/stores/rfcStore'
import { DISPLAY, MONO } from '../constants'
import { PlanPickerModal } from '../plan/plan-picker-modal'
import { ProviderLogo } from '../productos/provider-logo'
import type { GoFn } from '../types'
import { Btn, Card, CiecWarningBanner, Divider, HelpBox } from '../ui'
import {
  canPurchase,
  getPurchaseBlockStatus,
  hasUnverifiedTaxCertificate,
  isConnectedByEfirmaOnly,
  isSatConnected,
} from '../sat-connection.utils'
import { CiecBlockedScreen } from './ciec-blocked'
import { NeedsSatConnect } from './needs-sat-connect'

const KEY_ICONS: Array<[RegExp, LucideIcon]> = [
  [/domicilio/i, MapPin],
  [/cita/i, Calendar],
  [/sello|csd|firma/i, Key],
  [/regimen|régimen|actualiza/i, RefreshCcw],
  [/opinion|opinión|constancia/i, Stamp],
]

function iconFor(plan: Plan): LucideIcon {
  const haystack = `${plan.key} ${plan.name}`
  for (const [pattern, Icon] of KEY_ICONS) {
    if (pattern.test(haystack)) return Icon
  }
  return FileText
}

const ROW_ACCENTS = [
  { bg: 'var(--coral-soft)', fg: 'var(--violet-ink)' },
  { bg: 'var(--brand-50)', fg: 'var(--brand-700)' },
  { bg: 'var(--amber-soft)', fg: 'var(--violet-ink)' },
]

function description(plan: Plan): string | null {
  if (plan.shortDescription) return plan.shortDescription
  const [first] = resolvePlanFeatures(plan)
  return first ?? null
}

interface TramitesScreenProps {
  /** Manda a "Mi plan" y abre el modal de planes y pago. */
  onContratar: () => void
  go: GoFn
}

export function TramitesScreen({ onContratar, go }: TramitesScreenProps) {
  const { hasRfc, loading: loadingRfc } = useHasRfc()
  const { selectedRfcInfo } = useRfcStore()
  const [catalog, setCatalog] = useState<AdditionalProceduresCatalog>(EMPTY_ADDITIONAL_PROCEDURES)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Servicios adicionales (Timbrame, Venvers, Doc2Sign): los que ya tiene, los pague él o su empresa.
  const [services, setServices] = useState<MyServices | null>(null)
  // RFC sin acceso al SAT: carrito propio con solo los trámites que se venden sin acceso (no pasa por Mi plan,
  // que sigue pidiendo conexión o constancia). Catálogo del RFC: el back filtra por elegibilidad.
  const [satFreeCatalog, setSatFreeCatalog] = useState<PlansCatalog>(EMPTY_PLANS_CATALOG)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerProcedureId, setPickerProcedureId] = useState<number | null>(null)
  const rfc = selectedRfcInfo?.rfc ?? null
  const purchasable = canPurchase(selectedRfcInfo)

  useEffect(() => {
    if (!rfc || purchasable) return
    let cancelled = false
    void (async () => {
      const res = await getPlans(rfc)
      if (!cancelled && res.success) setSatFreeCatalog(res.value)
    })()
    return () => {
      cancelled = true
    }
  }, [rfc, purchasable])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [res, svc] = await Promise.all([getAdditionalProcedures(), getMyServices(selectedRfcInfo?.rfc ?? null)])
      if (cancelled) return
      if (res.success) setCatalog(res.value)
      else setError(res.error.message)
      if (svc.success) setServices(svc.value)
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [selectedRfcInfo?.rfc])

  if (loadingRfc) return null
  if (!hasRfc) return <NeedsSatConnect go={go} feature="ver trámites adicionales" />
  // D1: trámites también es compra, bloquea en estado 0 (sin verificar)… salvo con constancia
  // registrada (spec-venta-con-constancia-subida.md). Tras la espera, el bloqueo ofrece subirla.
  // Excepción: los trámites que se venden sin acceso al SAT (cita, domicilio, sellos) se ofrecen aunque
  // el RFC no tenga acceso; el resto queda deshabilitado y el aviso de conectar el SAT no se cierra.
  const ciecBlock = getPurchaseBlockStatus(selectedRfcInfo)
  const { satProcedures, extraDeclarations } = catalog
  const hasSatFreeProducts = satProcedures.some(isSellableWithoutSatAccess)
  if (!purchasable) {
    // Hasta tener el catálogo no se sabe si hay trámites sin acceso que ofrecer.
    if (loading) {
      return (
        <div className="flex items-center gap-2 text-[14px] py-6" style={{ color: 'var(--ink-500)' }}>
          <Loader2 size={18} className="animate-spin" /> Cargando trámites disponibles…
        </div>
      )
    }
    if (!hasSatFreeProducts) {
      if (!ciecBlock) return <NeedsSatConnect go={go} feature="ver trámites adicionales" />
      return <CiecBlockedScreen go={go} state={ciecBlock} allowCsfUpload />
    }
  }
  const satFreeMode = !purchasable
  const canBuy = (plan: Plan) => !satFreeMode || isSellableWithoutSatAccess(plan)
  const handleSolicitar = (plan: Plan) => {
    if (!satFreeMode) {
      onContratar()
      return
    }
    setPickerProcedureId(plan.id)
    setPickerOpen(true)
  }

  const isEmpty = !loading && satProcedures.length === 0 && extraDeclarations.length === 0

  return (
    <div className="flex flex-col gap-6">
      {satFreeMode && (
        <CiecWarningBanner
          go={go}
          variant={ciecBlock === 'invalid' ? 'invalid' : ciecBlock === 'unverified' ? 'unverified' : 'sin-acceso'}
        />
      )}
      {hasUnverifiedTaxCertificate(selectedRfcInfo) && !isSatConnected(selectedRfcInfo) && (
        <CiecWarningBanner go={go} variant="constancia" />
      )}
      {isConnectedByEfirmaOnly(selectedRfcInfo) && <CiecWarningBanner go={go} variant="efirma" />}
      <HelpBox>
        Aquí están los trámites <strong>extra</strong> que puedes contratar cuando los necesites. Ninguno viene incluido
        en tu plan: se contratan y pagan por separado.
      </HelpBox>

      {loading && (
        <div className="flex items-center gap-2 text-[14px] py-6" style={{ color: 'var(--ink-500)' }}>
          <Loader2 size={18} className="animate-spin" /> Cargando trámites disponibles…
        </div>
      )}

      {error && (
        <div
          className="text-[13px] font-semibold px-4 py-2.5 rounded-xl"
          style={{ background: 'var(--coral-soft)', color: 'var(--violet-ink)' }}
        >
          {error}
        </div>
      )}

      {isEmpty && !error && (
        <div
          className="rounded-3xl p-6 text-[13.5px]"
          style={{ background: 'var(--card-muted)', border: '1px solid var(--border)', color: 'var(--ink-500)' }}
        >
          Por ahora no hay trámites adicionales disponibles.
        </div>
      )}

      {services && services.contracted.length > 0 && (
        <div data-tour="servicios-list">
          <div className="text-[18px] font-bold mb-1" style={{ ...DISPLAY, color: 'var(--ink-900)' }}>
            Tus servicios
          </div>
          <div className="text-[13.5px] mb-4" style={{ color: 'var(--ink-500)' }}>
            Herramientas de otros proveedores que usas desde tu cuenta de Contabilízate.
          </div>
          <Card>
            <div>
              {services.contracted.map((s, i, arr) => {
                const byCompany = s.payerType === 2
                const ends = s.endsAt ? new Date(s.endsAt).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : null
                return (
                  <div key={s.subscriptionId}>
                    <div className="flex items-center gap-3 px-4 py-4">
                      <ProviderLogo src={s.logoUrl} providerKey={s.providerKey} label={s.name} size={44} className="flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-[14.5px]">{s.name}</div>
                        <div className="text-[12.5px] mt-0.5" style={{ color: 'var(--ink-500)' }}>
                          {byCompany ? `Lo paga ${s.payerName ?? 'tu empresa'}` : `Lo pagas tú · ${formatMXN(s.priceMxn)}`}
                          {' · '}
                          {MY_SERVICE_STATUS[s.status] ?? ''}
                          {ends ? ` · ${s.status === 4 ? 'hasta' : 'renueva'} ${ends}` : ''}
                        </div>
                      </div>
                      {s.accessUrl && s.status === 2 ? (
                        <a href={s.accessUrl} target="_blank" rel="noreferrer" className="inline-flex items-center h-9 px-4 rounded-full text-[13px] font-bold" style={{ background: 'var(--brand-50)', color: 'var(--brand-700)' }}>
                          Entrar
                        </a>
                      ) : s.status === 1 ? (
                        <span className="text-[12px] font-semibold" style={{ color: 'var(--ink-400)' }}>Activando…</span>
                      ) : null}
                    </div>
                    {i < arr.length - 1 && <Divider />}
                  </div>
                )
              })}
            </div>
          </Card>
        </div>
      )}

      {satProcedures.length > 0 && (
        <div data-tour="tramites-list">
          <div className="text-[18px] font-bold mb-1" style={{ ...DISPLAY, color: 'var(--ink-900)' }}>
            Trámites con el SAT
          </div>
          <div className="text-[13.5px] mb-4" style={{ color: 'var(--ink-500)' }}>
            Nosotros los hacemos por ti, sin que tengas que ir a una oficina.
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {satProcedures.map((plan) => {
              const Icon = iconFor(plan)
              const desc = description(plan)
              return (
                <div
                  key={plan.id}
                  className="rounded-3xl p-5 flex flex-col gap-3"
                  style={{ background: 'var(--card)', border: '1px solid var(--border)', boxShadow: 'var(--sh-1)' }}
                >
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center"
                    style={{ background: 'var(--brand-50)', color: 'var(--brand-700)' }}
                  >
                    <Icon size={20} />
                  </div>
                  <div>
                    <div className="font-bold text-[15px]">{plan.name}</div>
                    {desc && (
                      <div className="text-[12.5px] mt-1" style={{ color: 'var(--ink-500)' }}>
                        {desc}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3 mt-auto pt-1">
                    <span className="text-[14.5px] font-extrabold" style={MONO}>
                      {formatMXN(plan.price)}
                      <span className="text-[11.5px] font-semibold ml-1" style={{ color: 'var(--ink-500)' }}>
                        {plan.currency}
                      </span>
                    </span>
                    {canBuy(plan) ? (
                      <Btn size="sm" kind="ghost" onClick={() => handleSolicitar(plan)}>
                        Solicitar
                      </Btn>
                    ) : (
                      <Btn size="sm" kind="ghost" disabled>
                        Requiere conectar tu SAT
                      </Btn>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {extraDeclarations.length > 0 && (
        <div>
          <div className="text-[18px] font-bold mb-1" style={{ ...DISPLAY, color: 'var(--ink-900)' }}>
            Declaraciones extras
          </div>
          <div className="text-[13.5px] mb-4" style={{ color: 'var(--ink-500)' }}>
            Estas no vienen en tu plan mensual y se cobran por separado.
          </div>
          <Card>
            <div>
              {extraDeclarations.map((plan, i, arr) => {
                const accent = ROW_ACCENTS[i % ROW_ACCENTS.length]
                const desc = description(plan)
                return (
                  <div key={plan.id}>
                    <div className="flex items-center gap-3 px-4 py-4">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0"
                        style={{ background: accent.bg, color: accent.fg }}
                      >
                        <FileText size={20} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-[14.5px]">{plan.name}</div>
                        {desc && (
                          <div className="text-[12.5px] mt-0.5" style={{ color: 'var(--ink-500)' }}>
                            {desc}
                          </div>
                        )}
                      </div>
                      <span className="text-[14.5px] font-extrabold mr-1" style={MONO}>
                        {formatMXN(plan.price)}
                      </span>
                      {canBuy(plan) ? (
                        <Btn size="sm" kind="ghost" onClick={() => handleSolicitar(plan)}>
                          Contratar
                        </Btn>
                      ) : (
                        <Btn size="sm" kind="ghost" disabled>
                          Requiere conectar tu SAT
                        </Btn>
                      )}
                    </div>
                    {i < arr.length - 1 && <Divider />}
                  </div>
                )
              })}
            </div>
          </Card>
        </div>
      )}

      {!loading && !isEmpty && (
        <div className="rounded-3xl p-5" style={{ background: 'var(--card-muted)', border: '1px solid var(--border)' }}>
          <div className="text-[13px] leading-relaxed" style={{ color: 'var(--ink-500)' }}>
            {satFreeMode ? (
              <>
                Todos los precios incluyen IVA. Los trámites habilitados se contratan desde aquí; para los demás,
                conecta tu SAT.
              </>
            ) : (
              <>
                Todos los precios incluyen IVA. Ningún trámite de esta lista está incluido en tu plan; se contrata
                aparte desde <strong>Mi plan</strong>.
              </>
            )}
          </div>
        </div>
      )}

      {satFreeMode && rfc && (
        <PlanPickerModal
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          rfc={rfc}
          catalog={satFreeCatalog}
          onPaid={() => {}}
          satFreeOnly
          initialProcedureId={pickerProcedureId}
          onConnectSat={() => go('estatus-sat')}
        />
      )}
    </div>
  )
}
