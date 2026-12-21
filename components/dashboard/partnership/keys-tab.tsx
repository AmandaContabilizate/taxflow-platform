'use client'

import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, KeyRound, Loader2 } from 'lucide-react'
import { getActiveKey } from '@/features/partnership/actions/getActiveKey.action'
import { getIdentityBaseUrl } from '@/features/partnership/actions/getIdentityBaseUrl.action'
import type { NewKeyResponse, ProviderKeyItem } from '@/features/partnership/types'
import { MONO } from '../constants'
import { Btn, Card, Tabs } from '../ui'
import { GenerateKeyModal } from './generate-key-modal'
import { KeysCodeExamples } from './keys-code-examples'
import { KeysSignOutExamples } from './keys-signout-examples'
import { SigningKeysCard } from './signing-keys-card'
import { DEFAULT_SSO_SYSTEM, SSO_SYSTEMS, type SsoSystem } from './sso-systems'

export function KeysTab() {
  const [activeKey, setActiveKey] = useState<ProviderKeyItem | null>(null)
  const [providerName, setProviderName] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [identityBaseUrl, setIdentityBaseUrl] = useState<string>('')
  const [modalOpen, setModalOpen] = useState(false)
  const [keysVersion, setKeysVersion] = useState(0)
  const [system, setSystem] = useState<SsoSystem>(DEFAULT_SSO_SYSTEM)
  const systemIndex = SSO_SYSTEMS.findIndex((s) => s.value === system)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await getActiveKey()
    if (res.success) {
      setActiveKey(res.value.key)
      setProviderName(res.value.providerName)
    } else setError(res.error.message)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
    getIdentityBaseUrl().then(setIdentityBaseUrl)
  }, [load])

  function handleGenerated(result: NewKeyResponse) {
    setActiveKey({
      providerKeyId: result.providerKeyId,
      privateKeyPrefijo: result.privateKeyPrefijo,
      privateKeyPostfijo: result.privateKeyPostfijo,
      createdAt: result.createdAt,
      isActive: true,
      providerName: result.providerName,
    })
    if (result.providerName) setProviderName(result.providerName)
    setKeysVersion((v) => v + 1)
  }

  return (
    <div className="flex flex-col gap-4 max-w-full">
      <Card className="p-5">
        <div className="text-[15px] font-extrabold mb-3" style={{ color: 'var(--ink-900)' }}>
          Llave activa
        </div>

        {error ? (
          <div className="flex items-center gap-2 text-[13.5px]" style={{ color: 'var(--violet-ink)' }}>
            <AlertCircle size={16} /> {error}
          </div>
        ) : loading ? (
          <div className="flex items-center gap-2 py-4" style={{ color: 'var(--ink-500)' }}>
            <Loader2 size={16} className="animate-spin" /> Cargando…
          </div>
        ) : activeKey ? (
          <div className="space-y-1.5 text-[13.5px]" style={{ color: 'var(--ink-700)' }}>
            <p>
              <span className="font-bold" style={{ color: 'var(--ink-900)' }}>Prefijo:</span>{' '}
              <code style={MONO}>{activeKey.privateKeyPrefijo ?? '—'}</code>
            </p>
            <p>
              <span className="font-bold" style={{ color: 'var(--ink-900)' }}>Postfijo:</span>{' '}
              <code style={MONO}>{activeKey.privateKeyPostfijo ?? '—'}</code>
            </p>
            <p>
              <span className="font-bold" style={{ color: 'var(--ink-900)' }}>Creada:</span>{' '}
              {new Date(activeKey.createdAt).toLocaleString('es-MX')}
            </p>
          </div>
        ) : (
          <div className="text-[13.5px]" style={{ color: 'var(--ink-500)' }}>
            No hay llaves activas.
          </div>
        )}
      </Card>

      <div>
        <Btn kind="primary" size="sm" onClick={() => setModalOpen(true)}>
          <KeyRound size={15} /> Crear nueva llave
        </Btn>
      </div>

      <GenerateKeyModal open={modalOpen} onOpenChange={setModalOpen} onGenerated={handleGenerated} />

      <SigningKeysCard refreshToken={keysVersion} />

      <Card className="p-5">
        <div className="text-[15px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
          Proyecto destino
        </div>
        <div className="text-[13px] mt-1 mb-3" style={{ color: 'var(--ink-500)' }}>
          El mismo SSO (misma llave y mismo token) puede abrir cualquiera de las dos aplicaciones. Elija a cuál
          entra el usuario: el valor va en el parámetro <code style={MONO}>system</code> del acceso y del cierre de
          sesión, y los ejemplos de abajo se actualizan.
        </div>
        <Tabs
          items={SSO_SYSTEMS.map((s) => s.label)}
          active={systemIndex}
          onChange={(i) => setSystem(SSO_SYSTEMS[i].value)}
        />
        <div className="text-[12.5px] mt-2" style={{ color: 'var(--ink-500)' }}>
          {SSO_SYSTEMS[systemIndex].hint}
        </div>
      </Card>

      <KeysCodeExamples providerName={providerName} identityBaseUrl={identityBaseUrl} system={system} />
      <KeysSignOutExamples providerName={providerName} identityBaseUrl={identityBaseUrl} system={system} />
    </div>
  )
}
