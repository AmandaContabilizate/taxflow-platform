'use client';

import { Bell, ChevronDown, ChevronRight, FilePlus2, Gem, Gift, Handshake, HelpCircle, IdCard, LogOut, Receipt, ShieldCheck, Sparkles, Trash2, UserRound } from 'lucide-react';
import { useSeasonal } from '@/components/seasonal/SeasonalProvider';
import { useEffect, useState, type ComponentType } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { getActivePlan } from '@/features/account/actions/getActivePlan.action';
import { getSalePayments } from '@/features/account/actions/getSalePayments.action';
import { periodLabel, type ActivePlan, type SalePayment } from '@/features/account/types';
import { getAccountantByRfc } from '@/features/assignments/actions/getAccountantByRfc.action';
import { getMyPartnerLinks } from '@/features/partnership/actions/partnerTaxpayers.action';
import type { OwnerPartnerLink } from '@/features/partnership/types';
import { useRfcStore } from '@/features/taxpayers/stores/rfcStore';
import SatConnectScreen from '@/components/sat-connect-screen';
import { Modal } from '../modal';
import { PaymentsPanel } from '../cuenta/payments-panel';
import { SecurityForm } from '../cuenta/security-form';
import { DeleteAccountForm } from '../cuenta/delete-account-form';
import { PartnerAccessPanel } from '../cuenta/partner-access-panel';
import { EmailChangeForm, partnerBlockedText } from '../cuenta/email-change-form';
import { RoleSwitcher } from '../roles/role-switcher';
import { useMyRoles } from '@/features/roles/hooks/useMyRoles';
import { MisEmpresasSection } from '../empresa/mis-empresas';
import { MiEmpresaCard } from '../empresa/mi-empresa-card';
import { DISPLAY, MONO } from '../constants';
import type { GoFn } from '../types';
import { Btn, Card, CiecUpdateModal, Divider } from '../ui';
import { getCiecBlockStatus, isConnectedByEfirmaOnly } from '../sat-connection.utils';

type ActionKey = 'seguridad' | 'pagos' | 'datos-fiscales';

interface PaymentsState {
  loading: boolean;
  error: string | null;
  items: SalePayment[];
  total: number;
}

const INITIAL_PAYMENTS: PaymentsState = { loading: true, error: null, items: [], total: 0 };

interface Props {
  fullName: string;
  email: string;
  rfc: string | null;
  role: string | null;
  initials: string;
  phoneNumber?: string;
  /** Nombre del partner que administra el acceso (iframe); null si puede cambiar su correo. */
  emailChangeBlockedBy?: string | null;
  isClient?: boolean;
  /** Dar de baja su propia contabilidad: solo roles cliente (el staff da de baja a otros desde el backoffice). */
  canSelfDeactivate?: boolean;
  /** Administrador de empresa con Empresa.VerFacturacion: tarjeta "Mi empresa" (usuarios, cupo y último estado de cuenta). */
  showCompanyCard?: boolean;
  go: GoFn;
  onLogout: () => void;
  signingOut: boolean;
}

/**
 * Mismos cinco casos y mismos textos que `connectionLabel` de FiscalDataScreen en la app móvil:
 * las dos pantallas tienen que decir lo mismo del mismo estado. El quinto —sin contraseña
 * guardada— existe porque 336 contribuyentes nunca capturaron una CIEC y decirles "Validando"
 * es mentirles (D3 del requerimiento de bloqueo por estado de CIEC).
 */
function ciecEstadoTexto(
  rfcInfo: Parameters<typeof getCiecBlockStatus>[0],
  efirmaOnly: boolean,
): { titulo: string; detalle: string } {
  if (rfcInfo?.ciecState === 1)
    return { titulo: 'Válida', detalle: 'Tu contraseña CIEC es válida' };
  if (efirmaOnly)
    return {
      titulo: 'Conectado por e.firma',
      detalle: 'Tu e.firma cubre tu acceso; tu CIEC no bloquea nada mientras esté activa',
    };
  if (rfcInfo?.ciecState === 2)
    return { titulo: 'Inválida', detalle: 'El SAT rechazó tu contraseña CIEC' };
  if (getCiecBlockStatus(rfcInfo) === 'unverified')
    return { titulo: 'Validando', detalle: 'Estamos validando tu CIEC, espera' };
  return { titulo: 'Sin CIEC capturada', detalle: 'Conecta tu SAT para activar tu información fiscal' };
}

export function CuentaScreen({ fullName, email, rfc, role, initials, phoneNumber, emailChangeBlockedBy = null, isClient = true, canSelfDeactivate = false, showCompanyCard = false, go, onLogout, signingOut }: Props) {
  const router = useRouter();
  const myRoles = useMyRoles();
  const { theme, setTheme } = useTheme();
  const seasonal = useSeasonal();
  const { selectedRfc, selectedRfcInfo } = useRfcStore();
  const [plan, setPlan] = useState<ActivePlan | null>(null);
  const [accountant, setAccountant] = useState<{ loading: boolean; name: string | null }>({
    loading: true,
    name: null,
  });
  const [payments, setPayments] = useState<PaymentsState>(INITIAL_PAYMENTS);
  const [active, setActive] = useState<ActionKey | null>(null);
  const [showFiscalModal, setShowFiscalModal] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showCiecModal, setShowCiecModal] = useState(false);
  // Aliados con acceso a los RFC de la cuenta (Partner API). La fila solo aparece si hay alguno.
  const [partnerLinks, setPartnerLinks] = useState<OwnerPartnerLink[]>([]);
  const [showPartnersModal, setShowPartnersModal] = useState(false);
  const loadPartnerLinks = async () => {
    const res = await getMyPartnerLinks();
    if (res.success) setPartnerLinks(res.value);
  };
  useEffect(() => {
    void loadPartnerLinks();
  }, []);
  const pendingPartnerLinks = partnerLinks.filter((l) => l.status === 'pending_consent').length;
  // El correo confirmado se pinta de inmediato; router.refresh() vuelve a resolver la cookie en /dashboard.
  const [currentEmail, setCurrentEmail] = useState(email);
  useEffect(() => setCurrentEmail(email), [email]);
  const emailChangeBlocked = emailChangeBlockedBy != null;

  const activeRfc = selectedRfc ?? rfc;
  // Con e.firma activa está conectado sin importar la CIEC (mismo bug ya corregido en la móvil).
  const ciecState = selectedRfcInfo?.ciecState;
  const efirmaOnly = isConnectedByEfirmaOnly(selectedRfcInfo);
  const ciecEstado = ciecEstadoTexto(selectedRfcInfo, efirmaOnly);
  const [pushPermission, setPushPermission] = useState<string>('default');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPushPermission(Notification.permission);
    }
  }, []);

  const handleRequestPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert('Tu navegador no soporta notificaciones push.');
      return;
    }
    const perm = await Notification.requestPermission();
    setPushPermission(perm);
    if (perm === 'granted') {
      alert('¡Notificaciones activadas con éxito en este dispositivo!');
    } else if (perm === 'denied') {
      alert('Las notificaciones fueron bloqueadas en los ajustes de tu navegador.');
    }
  };

  useEffect(() => {
    if (!isClient || !activeRfc) return;
    let cancelled = false;
    setAccountant({ loading: true, name: null });
    setPayments(INITIAL_PAYMENTS);

    void (async () => {
      const [planRes, accRes, payRes] = await Promise.all([getActivePlan(activeRfc), getAccountantByRfc(activeRfc), getSalePayments(activeRfc, 1, 50)]);
      if (cancelled) return;
      if (planRes.success) setPlan(planRes.value);
      setAccountant({ loading: false, name: accRes.success ? accRes.value.accountantName : null });
      setPayments(payRes.success ? { loading: false, error: null, items: payRes.value.items, total: payRes.value.total } : { loading: false, error: payRes.error.message, items: [], total: 0 });
    })();

    return () => {
      cancelled = true;
    };
  }, [activeRfc, isClient]);

  const planLabel = plan?.hasPlan ? `${plan.planName ?? 'Tu plan'}${plan.billingPeriod ? ` · ${periodLabel(plan.billingPeriod)}` : ''}` : 'Sin plan activo';

  const accountantLabel = accountant.loading ? 'Cargando…' : (accountant.name ?? 'Sin contador asignado');
  const paymentsLabel = payments.loading ? 'Cargando…' : payments.error ? 'No disponible' : payments.total > 0 ? `${payments.total} ${payments.total === 1 ? 'pago' : 'pagos'}` : 'Sin pagos registrados';

  const toggle = (key: ActionKey) => setActive((cur) => (cur === key ? null : key));

  const detail =
    active === 'pagos' ? (
      <PaymentsPanel
        loading={payments.loading}
        error={payments.error}
        items={payments.items}
        total={payments.total}
      />
    ) : null;

  return (
    <div className={`flex flex-col gap-7 items-start w-full ${active === 'datos-fiscales' ? 'lg:flex-row' : 'lg:flex-row'}`}>
      {/* Perfil */}
      <div className='w-full lg:w-[310px] lg:shrink-0 flex flex-col gap-6'>
        <Card>
          <div className='p-6'>
            <div className='flex items-center gap-4'>
              <div
                className='w-[60px] h-[60px] rounded-full flex items-center justify-center text-white text-[24px] font-extrabold flex-shrink-0'
                style={{ ...DISPLAY, background: 'linear-gradient(135deg,#00D3A1,#00AD87)' }}>
                {initials}
              </div>
              <div className='min-w-0'>
                <div
                  className='text-[19px] font-extrabold tracking-tight truncate'
                  style={DISPLAY}>
                  {fullName}
                </div>
                {isClient && activeRfc && (
                  <div
                    className='text-[12px] mt-0.5 truncate'
                    style={{ ...MONO, color: 'var(--ink-500)' }}>
                    {activeRfc}
                  </div>
                )}
              </div>
            </div>

            <div className='flex items-center justify-between gap-3 mt-3'>
              <div className='min-w-0'>
                <div
                  className='text-[11px] font-extrabold uppercase tracking-wider'
                  style={{ color: 'var(--ink-500)' }}>
                  Correo electrónico
                </div>
                <div
                  className='text-[12.5px] mt-0.5 truncate'
                  style={{ color: 'var(--ink-700)' }}>
                  {currentEmail}
                </div>
              </div>
              <Btn
                size='sm'
                kind='ghost'
                disabled={emailChangeBlocked}
                onClick={emailChangeBlocked ? undefined : () => setShowEmailModal(true)}>
                Cambiar
              </Btn>
            </div>
            {emailChangeBlocked && (
              <div
                className='text-[12px] mt-2'
                style={{ color: 'var(--ink-500)' }}>
                {partnerBlockedText(emailChangeBlockedBy)}
              </div>
            )}

            {phoneNumber && (
              <div
                className='text-[12.5px] mt-2 truncate flex items-center gap-2'
                style={{ color: 'var(--ink-500)' }}>
                <span>📱</span>
                <span style={{ color: 'var(--ink-700)' }}>{phoneNumber}</span>
              </div>
            )}

            {role && (
              <div
                className='inline-flex mt-2 px-2.5 py-1 rounded-full text-[11px] font-bold'
                style={{ background: 'var(--ink-50)', color: 'var(--ink-700)' }}>
                {role}
              </div>
            )}

            {isClient && (
              <>
                <Divider />

                <div className='flex items-center justify-between gap-3 pt-1'>
                  <div className='min-w-0'>
                    <div
                      className='text-[11px] font-extrabold uppercase tracking-wider'
                      style={{ color: 'var(--ink-500)' }}>
                      Mi plan
                    </div>
                    <div
                      className='text-[14.5px] font-bold mt-0.5 truncate'
                      style={{ color: 'var(--ink-900)' }}>
                      {planLabel}
                    </div>
                  </div>
                  <Btn
                    size='sm'
                    kind='primary'
                    onClick={() => go('plan')}>
                    Gestionar
                  </Btn>
                </div>
              </>
            )}
          </div>
        </Card>

        {isClient && (
        <Card>
          <div className='p-6'>
            <div
              className='text-[11px] font-extrabold uppercase tracking-wider mb-2'
              style={{ color: 'var(--ink-500)' }}>
              Estado de CIEC
            </div>
            <div className='flex items-center justify-between gap-3'>
              <div>
                <div
                  className='text-[15px] font-bold'
                  style={{ color: 'var(--ink-900)' }}>
                  {ciecEstado.titulo}
                </div>
                <div
                  className='text-[12px] mt-1'
                  style={{ color: 'var(--ink-500)' }}>
                  {ciecEstado.detalle}
                </div>
              </div>
              <div
                className='w-12 h-12 rounded-full flex items-center justify-center text-[20px] flex-shrink-0'
                style={{
                  background: ciecState === 1 ? 'var(--brand-50)' : ciecState === 2 && !efirmaOnly ? 'var(--coral-soft)' : 'var(--amber-soft)',
                  color: ciecState === 1 ? 'var(--brand-700)' : 'var(--violet-ink)',
                }}>
                {ciecState === 1 ? '✓' : ciecState === 2 && !efirmaOnly ? '✕' : '!'}
              </div>
            </div>
            {ciecState !== 1 && activeRfc && (
              <div className='mt-4'>
                <Btn size='sm' kind='ghost' onClick={() => setShowCiecModal(true)}>
                  Actualizar CIEC
                </Btn>
              </div>
            )}
          </div>
        </Card>
        )}
      </div>

      {/* Listas */}
      <div className='flex-1 min-w-0 w-full flex flex-col gap-6'>
        {myRoles.canSwitch && (
          <Section title='Rol activo'>
            <Card>
              <div className='p-4'>
                <p className='text-[12.5px] mb-3' style={{ color: 'var(--ink-500)' }}>
                  Tienes varios roles. El activo define tu menú y tus permisos, y es con el que entras al iniciar sesión.
                </p>
                <RoleSwitcher />
              </div>
            </Card>
          </Section>
        )}
        {/* Perfil Empresa (spec §5.3): empresas que lo vincularon y qué les autoriza ver. Vacío = no se pinta. */}
        {isClient && <MisEmpresasSection />}
        {/* Administrador de empresa: Facturación salió del menú lateral (2026-12-08) y vive aquí. */}
        {!isClient && showCompanyCard && <MiEmpresaCard go={go} />}
        {isClient && (
        <Section title='Gestión'>
          <Card>
            <AccountRow
              Icon={Gem}
              iconBg='var(--brand-50)'
              iconColor='var(--brand-700)'
              title='Mi plan'
              subtitle={planLabel}
              onClick={() => {
                go('plan');
                toggle('datos-fiscales');
              }}
            />
            <Divider />
            <AccountRow
              Icon={FilePlus2}
              iconBg='var(--coral-soft)'
              iconColor='var(--violet-ink)'
              title='Trámites adicionales'
              subtitle='Trámites con el SAT y declaraciones extra'
              onClick={() => {
                go('tramites');
                toggle('datos-fiscales');
              }}
            />
            <Divider />
            <AccountRow
              Icon={IdCard}
              iconBg='var(--sky-soft)'
              iconColor='var(--violet-ink)'
              title='Datos fiscales'
              subtitle={activeRfc ? `RFC ${activeRfc}` : 'RFC · régimen · domicilio'}
              onClick={() => setShowFiscalModal(true)}
              right={
                <ChevronDown
                  size={16}
                  style={{
                    color: 'var(--ink-300)',
                    transition: 'transform 0.2s',
                    transform: 'rotate(-90deg)',
                  }}
                />
              }
            />
            <Divider />
            <AccountRow
              Icon={UserRound}
              iconBg='var(--violet-soft)'
              iconColor='#7339FD'
              title='Tu contador asignado'
              subtitle={accountantLabel}
            />
            <Divider />
            <AccountRow
              Icon={Gift}
              iconBg='var(--brand-50)'
              iconColor='var(--brand-700)'
              title='Referidos'
              subtitle='Comparte tu código y gana créditos por cada cliente que compre'
              onClick={() => go('referidos')}
              right={<ChevronRight size={16} style={{ color: 'var(--ink-300)' }} />}
            />
            <Divider />
            <AccountRow
              Icon={Receipt}
              iconBg='var(--amber-soft)'
              iconColor='var(--violet-ink)'
              title='Mis pagos a Contabilízate'
              subtitle={paymentsLabel}
              onClick={() => toggle('pagos')}
              right={
                <ChevronDown
                  size={16}
                  style={{
                    color: 'var(--ink-300)',
                    transition: 'transform 0.2s',
                    transform: active === 'pagos' ? 'rotate(180deg)' : 'none',
                  }}
                />
              }
            />
            {active === 'pagos' && (
              <div className='lg:hidden px-4 pb-5 pt-1'>
                <PaymentsPanel
                  loading={payments.loading}
                  error={payments.error}
                  items={payments.items}
                  total={payments.total}
                />
              </div>
            )}
          </Card>
        </Section>
        )}

        <Section title='Preferencias'>
          <Card>
            <AccountRow
              Icon={Bell}
              title='Notificaciones'
              subtitle={
                pushPermission === 'granted'
                  ? 'Activadas en este dispositivo'
                  : pushPermission === 'denied'
                  ? 'Bloqueadas en el navegador'
                  : 'Toca para activar en este dispositivo'
              }
              onClick={handleRequestPush}
              right={
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                  pushPermission === 'granted'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                }`}>
                  {pushPermission === 'granted' ? 'Activado' : 'Activar'}
                </span>
              }
            />
            {seasonal.season && !seasonal.easterEgg && (
              <>
                <Divider />
                <AccountRow
                  Icon={Sparkles}
                  title='Decoración de temporada'
                  subtitle={
                    seasonal.enabled
                      ? 'Activada · toca para quitarla'
                      : 'Desactivada · toca para ponerla'
                  }
                  onClick={() => seasonal.setEnabled(!seasonal.enabled)}
                  right={
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      seasonal.enabled
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}>
                      {seasonal.enabled ? 'Activada' : 'Desactivada'}
                    </span>
                  }
                />
              </>
            )}
            <Divider />
            <AccountRow
              Icon={ShieldCheck}
              title='Seguridad'
              subtitle='Cambia tu contraseña'
              onClick={() => setShowSecurityModal(true)}
              right={
                <ChevronDown
                  size={16}
                  style={{
                    color: 'var(--ink-300)',
                    transition: 'transform 0.2s',
                    transform: 'rotate(-90deg)',
                  }}
                />
              }
            />
            {partnerLinks.length > 0 && (
              <>
                <Divider />
                <AccountRow
                  Icon={Handshake}
                  title='Aliados con acceso'
                  subtitle={
                    pendingPartnerLinks > 0
                      ? `${pendingPartnerLinks} solicitud${pendingPartnerLinks === 1 ? '' : 'es'} por responder`
                      : `${partnerLinks.length} empresa${partnerLinks.length === 1 ? '' : 's'} con acceso a tus RFC`
                  }
                  onClick={() => setShowPartnersModal(true)}
                  right={
                    pendingPartnerLinks > 0 ? (
                      <span className='px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'>
                        Por responder
                      </span>
                    ) : undefined
                  }
                />
              </>
            )}
            <Divider />
            <AccountRow
              Icon={HelpCircle}
              title='Centro de ayuda'
              subtitle='FAQ · chat humano'
              onClick={() => go('ayuda')}
            />
          </Card>
        </Section>

        <Btn
          block
          kind='ghost'
          onClick={signingOut ? undefined : onLogout}
          disabled={signingOut}
          style={{ color: '#B01F1F', borderColor: 'var(--danger-soft)' }}>
          <LogOut size={16} /> {signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </Btn>

        {canSelfDeactivate && (
          <Section title='Zona de riesgo'>
            <Card>
              <AccountRow
                Icon={Trash2}
                iconBg='var(--danger-soft)'
                iconColor='var(--danger)'
                title='Dar de baja mi contabilidad'
                subtitle='Da de baja uno o todos tus RFC'
                onClick={() => setShowDeleteModal(true)}
              />
            </Card>
          </Section>
        )}

        <div
          className='text-center text-[11px] font-semibold'
          style={{ color: 'var(--ink-400)' }}>
          Contabilízate · Hecho con cariño en México
        </div>
      </div>

      {/* Detalle de acción (desktop) */}
      {detail && (
        <div className='hidden lg:block lg:w-[360px] lg:shrink-0'>
          <Card>
            <div className='p-5'>{detail}</div>
          </Card>
        </div>
      )}

      {/* Modal de Datos Fiscales */}
      <Modal
        isOpen={showFiscalModal}
        onClose={() => setShowFiscalModal(false)}
        title='Datos fiscales'>
        <SatConnectScreen rfc={activeRfc} />
      </Modal>

      {/* Modal de actualizar CIEC (E2) */}
      {activeRfc && (
        <CiecUpdateModal isOpen={showCiecModal} onClose={() => setShowCiecModal(false)} rfc={activeRfc} />
      )}

      {/* Modal de cambio de correo */}
      <Modal
        isOpen={showEmailModal}
        onClose={() => setShowEmailModal(false)}
        title='Cambiar correo'>
        <EmailChangeForm
          key={showEmailModal ? 'open' : 'closed'}
          currentEmail={currentEmail}
          onChanged={(newEmail) => {
            setCurrentEmail(newEmail);
            router.refresh();
          }}
        />
      </Modal>

      {/* Modal de aliados con acceso (Partner API) */}
      <Modal
        isOpen={showPartnersModal}
        onClose={() => setShowPartnersModal(false)}
        title='Aliados con acceso'>
        <PartnerAccessPanel links={partnerLinks} onChanged={() => void loadPartnerLinks()} />
      </Modal>

      {/* Modal de Seguridad */}
      <Modal
        isOpen={showSecurityModal}
        onClose={() => setShowSecurityModal(false)}
        title='Seguridad'>
        <SecurityForm />
      </Modal>

      {/* Modal de baja de la contabilidad (solo roles cliente) */}
      {canSelfDeactivate && (
        <Modal
          isOpen={showDeleteModal}
          onClose={() => setShowDeleteModal(false)}
          title='Dar de baja mi contabilidad'>
          <DeleteAccountForm />
        </Modal>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div
        className='text-[11px] font-extrabold uppercase tracking-wider mb-2.5 px-1'
        style={{ color: 'var(--ink-500)' }}>
        {title}
      </div>
      {children}
    </div>
  );
}

interface AccountRowProps {
  Icon: ComponentType<{ size?: number }>;
  title: string;
  subtitle: string;
  iconBg?: string;
  iconColor?: string;
  onClick?: () => void;
  right?: React.ReactNode;
}

function AccountRow({ Icon, title, subtitle, iconBg, iconColor, onClick, right }: AccountRowProps) {
  const content = (
    <>
      <div
        className='w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0'
        style={{ background: iconBg ?? 'var(--ink-50)', color: iconColor ?? 'var(--ink-700)' }}>
        <Icon size={18} />
      </div>
      <div className='flex-1 min-w-0'>
        <div className='font-bold text-[14.5px]'>{title}</div>
        <div
          className='text-[12.5px] mt-0.5 truncate'
          style={{ color: 'var(--ink-500)' }}>
          {subtitle}
        </div>
      </div>
      {onClick
        ? (right ?? (
            <ChevronRight
              size={16}
              style={{ color: 'var(--ink-300)' }}
            />
          ))
        : null}
    </>
  );

  if (!onClick) {
    return <div className='w-full px-4 py-3.5 flex items-center gap-3'>{content}</div>;
  }

  return (
    <button
      type='button'
      onClick={onClick}
      className='w-full px-4 py-3.5 flex items-center gap-3 text-left transition hover:bg-[var(--ink-50)]'>
      {content}
    </button>
  );
}
