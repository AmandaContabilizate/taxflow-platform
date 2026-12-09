'use client'

import { AlertCircle, Loader2, Save } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { getCompanyConfiguration, saveCompanyConfiguration } from '@/features/empresa/actions/empleados.action'
import type { CompanyConfiguration, EmpresaError } from '@/features/empresa/types'
import { Card } from '../ui'

const inputStyle = {
  background: 'var(--input)',
  border: '1px solid var(--border)',
  color: 'var(--foreground)',
} as const

/**
 * Pestaña "Invitación y recordatorios" de Usuarios de mi empresa (producto Empleados,
 * spec-vista-empresarial-empleados §6): contacto que ven los empleados, plantilla de la invitación con huecos y las
 * tres banderas de recordatorio automático antes del 30 de abril. Nombre, RFC y cobro siguen en el backoffice.
 */
export function ConfiguracionPanel() {
  const [config, setConfig] = useState<CompanyConfiguration | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<EmpresaError | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getCompanyConfiguration()
      if (res.success) setConfig(res.value)
      else setError(res.error)
    } catch (e) {
      console.error('[ConfiguracionPanel] getCompanyConfiguration falló:', e)
      setError({ statusCode: 500, message: 'No pudimos cargar la configuración. Recarga la página e inténtalo de nuevo.' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const update = <K extends keyof CompanyConfiguration>(key: K, value: CompanyConfiguration[K]) => {
    setConfig((prev) => (prev ? { ...prev, [key]: value } : prev))
  }

  const submit = async () => {
    if (!config || saving) return
    setSaving(true)
    setNotice(null)
    try {
      const { defaultInviteSubject: _s, defaultInviteMessage: _m, ...input } = config
      const res = await saveCompanyConfiguration({
        ...input,
        contactEmail: input.contactEmail?.trim() || null,
        contactPhone: input.contactPhone?.trim() || null,
        inviteSubject: input.inviteSubject?.trim() || null,
        inviteMessage: input.inviteMessage?.trim() || null,
      })
      setNotice(res.success ? 'Configuración guardada.' : res.error.message)
    } catch (e) {
      console.error('[ConfiguracionPanel] saveCompanyConfiguration falló:', e)
      setNotice('No pudimos guardar. Inténtalo de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <Card><div className="py-10 flex items-center justify-center gap-2" style={{ color: 'var(--ink-500)' }}><Loader2 size={18} className="animate-spin" /> Cargando configuración…</div></Card>
  }
  if (error || !config) {
    return <Card><div className="py-10 text-center flex flex-col items-center gap-3"><AlertCircle size={22} style={{ color: 'var(--violet-ink)' }} /><div className="text-[13.5px]" style={{ color: 'var(--ink-700)' }}>{error?.message ?? 'No pudimos cargar la configuración.'}</div></div></Card>
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-4">
      <Card>
        <div className="p-5 flex flex-col gap-4">
          <div>
            <div className="text-[15px] font-extrabold" style={{ color: 'var(--ink-900)' }}>Plantilla de invitación</div>
            <div className="text-[12.5px]" style={{ color: 'var(--ink-500)' }}>Lo que recibe el empleado por correo con su liga de registro. Huecos: {'{nombre}'}, {'{empresa}'}, {'{ejercicio}'}, {'{liga}'}. Vacío = plantilla de Contabilízate.</div>
          </div>
          <Field label="Asunto">
            <input value={config.inviteSubject ?? ''} onChange={(e) => update('inviteSubject', e.target.value)} placeholder={config.defaultInviteSubject} maxLength={200} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none focus:ring-2" style={inputStyle} />
          </Field>
          <Field label="Mensaje">
            <textarea value={config.inviteMessage ?? ''} onChange={(e) => update('inviteMessage', e.target.value)} placeholder={config.defaultInviteMessage} maxLength={1000} rows={5} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none focus:ring-2 resize-none" style={inputStyle} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Correo de contacto" hint="Lo ven los empleados en invitaciones y recordatorios.">
              <input type="email" value={config.contactEmail ?? ''} onChange={(e) => update('contactEmail', e.target.value)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none focus:ring-2" style={inputStyle} />
            </Field>
            <Field label="Teléfono de contacto">
              <input type="tel" value={config.contactPhone ?? ''} onChange={(e) => update('contactPhone', e.target.value)} className="w-full px-3 py-2.5 rounded-lg text-[14px] outline-none focus:ring-2" style={inputStyle} />
            </Field>
          </div>
          <div className="text-[12px]" style={{ color: 'var(--ink-400)' }}>Nombre, RFC y datos de cobro de la empresa los administra Contabilízate.</div>
          {notice && <div className="text-[13px] px-3 py-2 rounded-lg" style={{ background: notice === 'Configuración guardada.' ? 'var(--brand-50)' : 'var(--danger-soft)', color: notice === 'Configuración guardada.' ? 'var(--brand-700)' : '#8B1E1E' }}>{notice}</div>}
          <div className="flex justify-end">
            <button type="button" onClick={() => void submit()} disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[13.5px] font-bold transition hover:opacity-95 cursor-pointer disabled:opacity-60" style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}>
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Guardar
            </button>
          </div>
        </div>
      </Card>

      <div className="flex flex-col gap-4">
        <Card>
          <div className="p-5">
            <div className="text-[15px] font-extrabold" style={{ color: 'var(--ink-900)' }}>Recordatorios automáticos</div>
            <div className="text-[12.5px] mb-2" style={{ color: 'var(--ink-500)' }}>Solo a empleados registrados que no han presentado. Cierre: 30 de abril.</div>
            <SwitchRow checked={config.remindD7} onChange={(v) => update('remindD7', v)} label="7 días antes del cierre" hint="Recordatorio por correo y notificación en Godín" />
            <SwitchRow checked={config.remindD3} onChange={(v) => update('remindD3', v)} label="3 días antes del cierre" hint="Recordatorio urgente" />
            <SwitchRow checked={config.remindD1} onChange={(v) => update('remindD1', v)} label="1 día antes del cierre" hint="Recordatorio final" last />
          </div>
        </Card>
        <Card>
          <div className="p-5">
            <div className="text-[15px] font-extrabold" style={{ color: 'var(--ink-900)' }}>Aviso de privacidad</div>
            <p className="text-[12.5px] leading-relaxed mt-1" style={{ color: 'var(--ink-700)' }}>Al registrarse en Godín el empleado acepta que la empresa consulte su registro, el avance de su declaración anual, los datos clave de su constancia y el resumen de sus gastos deducibles por categoría. La empresa no ve facturas, proveedores, ingresos ni saldo a favor.</p>
          </div>
        </Card>
      </div>
    </div>
  )
}

function SwitchRow({ checked, onChange, label, hint, last }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string; last?: boolean }) {
  return (
    <label className="flex items-center justify-between gap-4 py-3 cursor-pointer select-none" style={{ borderBottom: last ? 'none' : '1px solid var(--border)' }}>
      <span>
        <span className="block text-[13.5px] font-bold" style={{ color: 'var(--ink-900)' }}>{label}</span>
        <span className="block text-[12px]" style={{ color: 'var(--ink-500)' }}>{hint}</span>
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4 cursor-pointer" />
    </label>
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
