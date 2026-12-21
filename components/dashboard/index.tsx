'use client';

import { useState, useTransition, useEffect } from 'react'
import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { signOut } from '@/features/auth/actions'
import { RfcProvider } from '@/features/taxpayers/stores/rfcStore'
import SatConnectScreen from '@/components/sat-connect-screen'
import { DashboardHeader } from './header'
import NotificationCenterPage from '@/app/dashboard/notificaciones/page'
import { NotificationBell } from '@/components/notifications/NotificationBell'
import { PushNotificationPrompt } from './PushNotificationPrompt'
import { FloatingActions } from './floating-actions'
import { DISPLAY, TITLES, normalizeRole } from './constants'
import { PermissionsProvider } from './permissions'
import { DashboardQueryProvider } from './query-provider'
import { Sidebar } from './sidebar'
import { HelpButton } from './tutorial/HelpButton'
import { TutorialProvider } from './tutorial/TutorialProvider'
import { PostLoginRedirect } from './post-login-redirect'
import { RegularizationModeGate } from './regularization-mode-gate'
import type { DashboardProps, Screen } from './types'
import { useUrlState } from './url-state'
import { SeasonalProvider } from '@/components/seasonal/SeasonalProvider'
import { SeasonalDecorations } from '@/components/seasonal/SeasonalDecorations'
import type { SeasonalInit } from '@/lib/seasonal'
import {
  AprendeScreen,
  AyudaScreen,
  CancelacionesScreen,
  ClientesScreen,
  ContribuyentesScreen,
  PanelComercialScreen,
  PanelContadorScreen,
  PanelGerenciaContableScreen,
  CuentaScreen,
  DeclaracionesScreen,
  DeclaracionesRechazadasScreen,
  DeclaracionesPorPresentarScreen,
  DeclaracionesAnualesScreen,
  MonitorDescargasScreen,
  SimuladorStgScreen,
  AsignacionesScreen,
  CodigosDescuentoScreen,
  ProductosScreen,
  AprovisionamientoScreen,
  ComisionesScreen,
  ConfiguracionScreen,
  DiagnosticoScreen,
  DocumentosScreen,
  EquipoScreen,
  EquipoOperacionesScreen,
  EstatusSatScreen,
  FacturasScreen,
  HomeScreen,
  ManualScreen,
  MarketingScreen,
  DeclaracionesFuturasScreen,
  EmpresaResumenScreen,
  EmpresaPersonasScreen,
  EmpresaInvitacionesScreen,
  EmpresaCargaMasivaScreen,
  EmpresaDiagnosticoScreen,
  EmpresasActivacionesScreen,
  EmpresaFacturacionScreen,
  EmpresasVistaScreen,
  EmpresaUsuariosScreen,
  EmpresaGastosScreen,
  VentasPorActivarScreen,
  MisClientesScreen,
  NotificacionesScreen,
  OperacionesScreen,
  PartnersScreen,
  AdminPartnersScreen,
  PartnershipScreen,
  PermisosScreen,
  PlaceholderScreen,
  PlanScreen,
  ReferidosScreen,
  ProximamenteScreen,
  ReglasDeducibilidadScreen,
  TipsFiscalesScreen,
  ActividadesPendientesScreen,
  DescargaEspecialScreen,
  RegularizacionesScreen,
  RenovacionesScreen,
  RolesScreen,
  ReportesEjecutivosScreen,
  TipDetailScreen,
  TramitesScreen,
  TramitesAdicionalesScreen,
  UsuariosScreen,
  VentasScreen,
  VistaFiscalScreen,
} from './screens';

// Pantallas de tablas/listados densos que aprovechan todo el ancho disponible.
// El resto se mantiene en max-w-[1280px] para lectura cómoda.
const WIDE_SCREENS = new Set<Screen>([
  'operaciones',
  'declaraciones-rechazadas',
  'declaraciones-por-presentar',
  'declaraciones-anuales',
  'monitor-descargas',
  'simulador-stg',
  'cancelaciones',
  'declaraciones-futuras',
  'ventas-por-activar',
  'regularizaciones',
  'tramites-adicionales',
  'tramites',
  'mis-clientes',
  'equipo-operaciones',
  'clientes',
  'contribuyentes',
  'usuarios',
  'codigos-descuento',
  'productos',
  'aprovisionamiento',
  'renovaciones',
  'ventas',
  'roles',
  'reglas-deducibilidad',
  'actividades-pendientes',
  'descarga-especial',
  'plan',
  'home',
  'vista-fiscal',
  'diagnostico',
  'estatussat',
  'facturas',
  'george',
  'documentos',
  'manual',
  'ayuda',
  'partnership',
  'centro-notificaciones',
]);

const isScreen = (v: string | null): v is Screen =>
  !!v && Object.prototype.hasOwnProperty.call(TITLES, v)

const NO_SEASON: SeasonalInit = { season: null, easterEgg: false, eggAllowed: false, enabled: null }

export default function Dashboard({ fullName, email, rfc, role, permissions, userId, phoneNumber, emailChangeBlockedBy, tutorialAutostart = false, seasonal = NO_SEASON }: DashboardProps) {
  const { params, setParams } = useUrlState()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [autoOpenPlanPicker, setAutoOpenPlanPicker] = useState(false)
  const [signingOut, startSignOut] = useTransition()
  const isClient = normalizeRole(role) === 'guest'

  // La URL manda. `localStorage` solo cubre la entrada limpia a /dashboard
  // (sin query), para seguir cayendo en la última pantalla usada.
  const fromUrl = params.get('s')
  const screen: Screen = isScreen(fromUrl) ? fromUrl : 'home'
  // Portal "Mi empresa": el inicio ya saluda a la empresa dentro del resumen; el encabezado usa el título de Resumen.
  const roleKeyHeader = normalizeRole(role)
  const headerScreen: Screen = screen === 'home' && (roleKeyHeader === 'empresa' || roleKeyHeader === 'external-provider') ? 'empresa-resumen' : screen

  useEffect(() => {
    if (isScreen(fromUrl)) return
    // En la hidratación `fromUrl` sale vacío (snapshot de servidor) aunque la URL ya traiga `s`: sin esta
    // revisión se pisaba un deep link (p. ej. abrir "Solicitar descarga" en otra pestaña) con la pantalla guardada.
    if (isScreen(new URLSearchParams(window.location.search).get('s'))) return
    const saved = localStorage.getItem('dashboard-screen')
    if (isScreen(saved) && saved !== 'home') setParams({ s: saved }, { replace: true })
  }, [fromUrl, setParams])

  useEffect(() => {
    localStorage.setItem('dashboard-screen', screen)
  }, [screen])

  const initials =
    (fullName || email)
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'U';
  const firstName = fullName.split(' ')[0] || 'Usuario';

  // Cambiar de pantalla limpia el estado profundo de la anterior (contribuyente,
  // declaración abierta, filtros); si no, quedan parámetros huérfanos en la URL.
  const go = (s: Screen) => {
    setParams({
      s,
      rfc: null,
      regimen: null,
      decl: null,
      year: null,
      period: null,
      status: null,
      skip: null,
      pmode: null,
      pyear: null,
      pmonth: null,
      estatus: null,
      tip: null,
    })
    setMobileOpen(false)
    window.scrollTo(0, 0)
  }

  // Tips fiscales (spec-tips-fiscales §6): el detalle lleva el id en la URL (?s=tip-detail&tip=123).
  const openTip = (tipId: number) => {
    setParams({
      s: 'tip-detail',
      tip: tipId,
      rfc: null,
      regimen: null,
      decl: null,
      year: null,
      period: null,
      status: null,
      skip: null,
      pmode: null,
      pyear: null,
      pmonth: null,
      estatus: null,
    })
    setMobileOpen(false)
    window.scrollTo(0, 0)
  }
  const handleLogout = () => {
    startSignOut(() => {
      signOut();
    });
  };
  // Desde Trámites: manda a "Mi plan" y deja que la pantalla abra el modal de pago.
  const goToPlanPicker = () => {
    setAutoOpenPlanPicker(true);
    go('plan');
  };

  return (
    <SeasonalProvider init={seasonal} mode="user">
    <DashboardQueryProvider>
    <PermissionsProvider permissions={permissions}>
    <RfcProvider>
    <TutorialProvider
      enabled={isClient}
      autostart={tutorialAutostart}
      userId={userId}
      go={go}
      screen={screen}
      openMobileMenu={() => setMobileOpen(true)}
    >
      {isClient && <PostLoginRedirect go={go} />}
      {/* Modo secuencial 612: diálogo no cerrable hasta que el cliente elija esperar / de golpe. */}
      {isClient && <RegularizationModeGate />}
      <div
        className={`grid min-h-screen transition-all duration-300 ${sidebarCollapsed ? 'lg:grid-cols-[80px_1fr]' : 'lg:grid-cols-[260px_1fr]'}`}
        style={{ background: 'var(--background)', color: 'var(--foreground)' }}>
        <Sidebar
          screen={screen}
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
          go={go}
          initials={initials}
          firstName={firstName}
          onLogout={handleLogout}
          signingOut={signingOut}
          role={role}
          permissions={permissions}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />

        {/* Botón de colapso flotante */}
        <button
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          aria-label={sidebarCollapsed ? 'Expandir menú' : 'Contraer menú'}
          title={sidebarCollapsed ? 'Expandir menú' : 'Contraer menú'}
          className='hidden lg:flex fixed top-6 z-[85] items-center justify-center rounded-lg transition-all duration-300 hover:opacity-80'
          style={{
            width: '32px',
            height: '32px',
            background: 'rgba(115,57,253, 0.1)',
            color: '#7339FD',
            border: '1px solid rgba(115,57,253, 0.2)',
            left: sidebarCollapsed ? 'calc(80px - 16px)' : 'calc(260px - 16px)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(115,57,253, 0.15)';
            e.currentTarget.style.borderColor = 'rgba(115,57,253, 0.3)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(115,57,253, 0.1)';
            e.currentTarget.style.borderColor = 'rgba(115,57,253, 0.2)';
          }}>
          {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>

        <main className={`min-w-0 px-5 py-6 lg:px-10 lg:py-7 pb-20 ${WIDE_SCREENS.has(screen) ? 'w-full' : 'max-w-[1280px]'}`}>
          <div className='sticky top-0 z-20 flex items-center justify-between gap-4 py-2.5 mb-5 backdrop-blur-md' style={{ background: 'var(--background)' }}>
            <div className='flex items-center gap-3 flex-1'>
              <button
                onClick={() => setMobileOpen(true)}
                aria-label='Abrir menú'
                className='lg:hidden w-10 h-10 rounded-full flex items-center justify-center'
                style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <Menu size={18} />
              </button>
              <div>
                <div
                  className='seasonal-title text-[26px] lg:text-[32px] font-extrabold tracking-tight leading-tight'
                  style={{ ...DISPLAY, color: 'var(--ink-900)' }}>
                  {headerScreen === 'home' ? `Hola, ${firstName} 👋` : (TITLES[headerScreen]?.[0] ?? '')}
                </div>
                <div
                  className='text-[14px] font-semibold mt-1'
                  style={{ color: 'var(--ink-500)' }}>
                  {TITLES[headerScreen]?.[1] ?? ''}
                </div>
              </div>
            </div>
            {isClient ? (
              <>
                <div className='hidden lg:flex'>
                  <DashboardHeader go={go} />
                </div>
                {/* En móvil el header no se pinta: el "?" de tutoriales se queda a la mano. */}
                <div className='lg:hidden flex items-center'>
                  <HelpButton />
                </div>
              </>
            ) : (
              <div className='hidden lg:flex items-center gap-2'>
                <NotificationBell />
              </div>
            )}
          </div>

          <PushNotificationPrompt userId={userId} />
          {isClient && <FloatingActions go={go} showReferidos={screen !== 'referidos'} />}

          <ScreenRouter
            screen={screen}
            go={go}
            rfc={rfc}
            fullName={fullName}
            email={email}
            firstName={firstName}
            initials={initials}
            onLogout={handleLogout}
            signingOut={signingOut}
            role={role}
            permissions={permissions}
            userId={userId}
            phoneNumber={phoneNumber}
            emailChangeBlockedBy={emailChangeBlockedBy}
            autoOpenPlanPicker={autoOpenPlanPicker}
            onPlanPickerHandled={() => setAutoOpenPlanPicker(false)}
            goToPlanPicker={goToPlanPicker}
            openTip={openTip}
            tipId={Number(params.get('tip')) || null}
          />
        </main>
      </div>
      <SeasonalDecorations placement="dashboard" sidebarCollapsed={sidebarCollapsed} showSnow={screen === 'home'} />
    </TutorialProvider>
    </RfcProvider>
    </PermissionsProvider>
    </DashboardQueryProvider>
    </SeasonalProvider>
  );
}

interface RouterProps {
  screen: Screen;
  go: (s: Screen) => void;
  rfc: string | null;
  fullName: string;
  email: string;
  firstName: string;
  initials: string;
  onLogout: () => void;
  signingOut: boolean;
  role: string | null;
  permissions: string[];
  userId?: string | null;
  phoneNumber?: string | null;
  emailChangeBlockedBy?: string | null;
  autoOpenPlanPicker: boolean;
  onPlanPickerHandled: () => void;
  goToPlanPicker: () => void;
  /** Tips fiscales: abre el detalle con ?tip=id. */
  openTip: (tipId: number) => void;
  /** Id del tip abierto (?tip=). */
  tipId: number | null;
}

function ScreenRouter({ screen, go, rfc, fullName, email, firstName, initials, onLogout, signingOut, role, permissions, userId, phoneNumber, emailChangeBlockedBy, autoOpenPlanPicker, onPlanPickerHandled, goToPlanPicker, openTip, tipId }: RouterProps) {
  const roleKey = normalizeRole(role);
  const isGuest = roleKey === 'guest';

  // Pantallas compartidas por todos los roles
  if (screen === 'cuenta') {
    return (
      <CuentaScreen
        fullName={fullName}
        email={email}
        rfc={rfc}
        phoneNumber={phoneNumber ?? undefined}
        emailChangeBlockedBy={emailChangeBlockedBy ?? null}
        initials={initials}
        onLogout={onLogout}
        signingOut={signingOut}
        role={null}
        isClient={isGuest}
        showCompanyCard={permissions.includes('Empresa.VerFacturacion')}
        // Autobaja solo para roles cliente (Guest y Employee, igual que Jwt:Session:ClientRoles del
        // back). Employee se revisa crudo: normalizeRole lo manda a 'administrator'.
        canSelfDeactivate={isGuest || (role ?? '').trim().toLowerCase() === 'employee'}
        go={go}
      />
    );
  }
  if (screen === 'permisos') {
    return (
      <PermisosScreen
        initialPermissions={permissions}
        role={role}
      />
    );
  }
  if (screen === 'estatus-sat') {
    return <SatConnectScreen go={go} />;
  }

  if (!isGuest) {
    // Portal "Mi empresa" (spec-perfil-empresa): el inicio de los usuarios de una alianza es el
    // resumen de su empresa; el AdminPartnership sin claims Empresa.* (token viejo) sigue en Partnership.
    if (screen === 'home' && (roleKey === 'external-provider' || roleKey === 'empresa')) {
      return permissions.includes('Empresa.VerResumen') || roleKey === 'empresa'
        ? <EmpresaResumenScreen />
        : <PartnershipScreen />;
    }
    if (screen === 'empresa-resumen') {
      return <EmpresaResumenScreen />;
    }
    if (screen === 'empresa-personas') {
      return <EmpresaPersonasScreen canInvite={permissions.includes('Empresa.Invitar')} canContractServices={permissions.includes('Empresa.ContratarServicios')} />;
    }
    if (screen === 'empresa-invitaciones') {
      return <EmpresaInvitacionesScreen canInvite={permissions.includes('Empresa.Invitar')} />;
    }
    if (screen === 'empresa-carga-masiva') {
      return <EmpresaCargaMasivaScreen />;
    }
    if (screen === 'empresa-diagnostico') {
      return <EmpresaDiagnosticoScreen />;
    }
    if (screen === 'empresa-facturacion') {
      return <EmpresaFacturacionScreen go={go} />;
    }
    if (screen === 'empresa-usuarios') {
      return <EmpresaUsuariosScreen />;
    }
    if (screen === 'empresa-gastos') {
      return <EmpresaGastosScreen canExport={permissions.includes('Empresa.Exportar')} />;
    }
    if (screen === 'home') {
      // Cada dashboard tiene su propio permiso (Dashboard.*), administrable por rol.
      // Orden de especificidad: gerencia (embudo global) > ventas (embudo propio) >
      // contador (su cartera). Los dashboards futuros se agregan aquí.
      const dashGerencia = permissions.includes('Dashboard.GerenciaComercial');
      const dashVentas = permissions.includes('Dashboard.Ventas');
      const dashGerenciaContable = permissions.includes('Dashboard.GerenciaContable');
      const dashContador = permissions.includes('Dashboard.Contador');
      if (dashGerencia || dashVentas) {
        return (
          <PanelComercialScreen
            go={go}
            scopedToSeller={dashVentas && !dashGerencia}
            canReadCommissions={permissions.includes('Comercial.ReadOwnCommissions')}
          />
        );
      }
      if (dashGerenciaContable) {
        return <PanelGerenciaContableScreen />;
      }
      if (dashContador) {
        return <PanelContadorScreen go={go} />;
      }
      return (
        <PlaceholderScreen
          title='Dashboard'
          description='Aquí verás tus indicadores y accesos directos según tu rol.'
        />
      );
    }
    if (screen === 'operaciones') {
      return <OperacionesScreen currentUser={{ userId: userId ?? '', fullName }} permissions={permissions} />
    }
    if (screen === 'declaraciones-rechazadas') {
      return <DeclaracionesRechazadasScreen currentUser={{ userId: userId ?? '', fullName }} />
    }
    if (screen === 'declaraciones-por-presentar') {
      return <DeclaracionesPorPresentarScreen currentUser={{ userId: userId ?? '', fullName }} />
    }
    if (screen === 'monitor-descargas') {
      return <MonitorDescargasScreen />
    }
    if (screen === 'simulador-stg') {
      // La pantalla valida el claim por dentro (NoAccessState): `?s=simulador-stg` a mano no abre nada.
      return <SimuladorStgScreen />
    }
    if (screen === 'cancelaciones') {
      // La pantalla valida los claims por dentro (NoAccessState): `?s=cancelaciones` a mano no abre nada.
      return <CancelacionesScreen />
    }
    if (screen === 'declaraciones-futuras') {
      return <DeclaracionesFuturasScreen currentUser={{ userId: userId ?? '', fullName }} permissions={permissions} />
    }
    if (screen === 'ventas-por-activar') {
      return <VentasPorActivarScreen permissions={permissions} />
    }
    if (screen === 'regularizaciones') {
      return <RegularizacionesScreen currentUser={{ userId: userId ?? '', fullName }} permissions={permissions} />
    }
    if (screen === 'renovaciones') {
      return <RenovacionesScreen />
    }
    if (screen === 'tramites-adicionales') {
      return <TramitesAdicionalesScreen go={go} />;
    }
    if (screen === 'mis-clientes') {
      // Contador ve su cartera; gerencia (AssignAccountant) ve todas con filtro.
      return <MisClientesScreen permissions={permissions} userId={userId} />;
    }
    if (screen === 'clientes') {
      return <ClientesScreen permissions={permissions} />;
    }
    if (screen === 'contribuyentes') {
      return <ContribuyentesScreen permissions={permissions} />;
    }
    if (screen === 'usuarios') {
      // Alcance de vendedor: solo su embudo (referidos y códigos de descuento propios).
      return (
        <UsuariosScreen
          scopedToSeller={
            permissions.includes('Comercial.ReadOwnUsers') &&
            !permissions.includes('Backoffice.ReadUsers')
          }
        />
      );
    }
    if (screen === 'ventas') {
      return <VentasScreen />;
    }
    if (screen === 'equipo') {
      return <EquipoScreen canManageManagers={permissions.includes('Admin.ManageCommercialManagers')} />;
    }
    if (screen === 'partners') {
      return <PartnersScreen />;
    }
    if (screen === 'admin-partners') {
      return <AdminPartnersScreen />;
    }
    if (screen === 'empresas-activaciones') {
      return <EmpresasActivacionesScreen />;
    }
    if (screen === 'empresas-vista') {
      return <EmpresasVistaScreen />;
    }
    if (screen === 'codigos-descuento') {
      // permissions: Admin.AuthorizeHighDiscount habilita autorizar códigos fuera de tope.
      return <CodigosDescuentoScreen permissions={permissions} />;
    }
    if (screen === 'productos') {
      // Catálogo de productos: ManageProductos habilita alta/edición; ReadProductos solo consulta.
      return <ProductosScreen permissions={permissions} />;
    }
    if (screen === 'aprovisionamiento') {
      return <AprovisionamientoScreen />;
    }
    if (screen === 'asignaciones') {
      // Claim-driven: quien tiene Admin.ApproveAssignments revisa/aprueba;
      // la gerencia comercial (ManageAssignments) solicita/retira.
      return <AsignacionesScreen isAdmin={permissions.includes('Admin.ApproveAssignments')} />;
    }
    if (screen === 'comisiones') {
      return <ComisionesScreen permissions={permissions} go={go} />;
    }
    if (screen === 'roles') {
      return <RolesScreen currentUserId={userId ?? undefined} currentUserEmail={email || undefined} />;
    }
    if (screen === 'configuracion') {
      // Hub de configuración: cada card/tab se pinta según los claims Sistema.*
      return <ConfiguracionScreen permissions={permissions} />;
    }
    if (screen === 'declaraciones-anuales') {
      // La pantalla valida Contador.ReadTramites por dentro (NoAccessState).
      return <DeclaracionesAnualesScreen permissions={permissions} />;
    }
    if (screen === 'equipo-operaciones') {
      // Carga por contador + invitación de contadores (gerencia de contabilidad).
      return <EquipoOperacionesScreen permissions={permissions} />;
    }
    if (screen === 'partnership') {
      return <PartnershipScreen />;
    }
    if (screen === 'reglas-deducibilidad') {
      return <ReglasDeducibilidadScreen />;
    }
    if (screen === 'tips-fiscales') {
      return <TipsFiscalesScreen />;
    }
    if (screen === 'actividades-pendientes') {
      return <ActividadesPendientesScreen permissions={permissions} />;
    }
    if (screen === 'descarga-especial') {
      return <DescargaEspecialScreen />;
    }
    if (screen === 'marketing' || screen === 'notificaciones') {
      return <NotificacionesScreen />;
    }
    if (screen === 'centro-notificaciones') {
      return <NotificationCenterPage />;
    }
    if (screen === 'reportes-ejecutivos') {
      return <ReportesEjecutivosScreen permissions={permissions} />;
    }
    const [title, hint] = TITLES[screen] ?? ['Próximamente', ''];
    return (
      <PlaceholderScreen
        title={title}
        description={hint || undefined}
      />
    );
  }

  // Flujo Guest existente
  switch (screen) {
    case 'home':
      return (
        <HomeScreen
          go={go}
          firstName={firstName}
          openTip={openTip}
        />
      );
    case 'vista-fiscal':
      return <VistaFiscalScreen go={go} firstName={firstName} />;
    case 'declaraciones':
      return <DeclaracionesScreen go={go} currentUser={{ userId: userId ?? '', fullName }} />
    case 'facturas':
      return <FacturasScreen go={go} />;
    case 'george':
      // Funcionalidad sin terminar: se anuncia "Próximamente". La pantalla real
      // (GeorgeScreen) queda construida y reservada — restaurarla aquí al liberar.
      return <ProximamenteScreen />;
    case 'documentos':
      return <DocumentosScreen go={go} />;
    case 'diagnostico':
      return <DiagnosticoScreen go={go} />;
    case 'estatussat':
      return <EstatusSatScreen go={go} />;
    case 'aprende':
      return <AprendeScreen go={go} openTip={openTip} />;
    case 'tip-detail':
      return <TipDetailScreen go={go} tipId={tipId} />;
    case 'tramites':
      return <TramitesScreen onContratar={goToPlanPicker} go={go} />;
    case 'plan':
      return (
        <PlanScreen
          go={go}
          autoOpenPicker={autoOpenPlanPicker}
          onAutoOpenHandled={onPlanPickerHandled}
        />
      );
    case 'referidos':
      return <ReferidosScreen go={go} />;
    case 'centro-notificaciones':
      return <NotificationCenterPage />;
    case 'ayuda':
      return <AyudaScreen />;
    case 'manual':
      return <ManualScreen go={go} />;
    default:
      return null;
  }
}
