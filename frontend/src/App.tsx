import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Activity, AlertTriangle, ArrowRight, ArrowUpRight, BarChart3, CalendarDays, Database, Home, LockKeyhole, LogOut, ShieldAlert } from 'lucide-react'
import { API_URL, apiFetch, clearPrefetchedData, getPrefetchedData, prefetchData, type EstatusRow, type Interaction, type UsuarioRow } from './lib/api'
import { Badge, Button, Card, ChartSkeleton, type DashboardPayload } from './shared'

// --- Cálculos de las 3 señales del Resumen (puros, se derivan de los datos ya cargados) ---
const DAY_MS = 86_400_000

// Actividad del periodo: la API V2 entrega 30 fechas continuas hasta el último registro.
function computeActivity(dates: { fecha: string; total: number }[]) {
  if (!dates.length) return { current: 0, period: null as string | null }
  const dateLabel = (time: number) => new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(time)
  const first = new Date(`${dates[0].fecha}T00:00:00Z`).getTime()
  const last = new Date(`${dates[dates.length - 1].fecha}T00:00:00Z`).getTime()
  return { current: dates.reduce((sum, row) => sum + row.total, 0), period: `${dateLabel(first)} al ${dateLabel(last)}` }
}

// Retención: usuarios por estatus (activo / en_riesgo / inactivo).
function computeRetention(statuses: EstatusRow[]) {
  const by = (estatus: string) => statuses.find(row => row.estatus === estatus)?.total ?? 0
  const activo = by('activo')
  const enRiesgo = by('en_riesgo')
  const inactivo = by('inactivo')
  return { activo, enRiesgo, inactivo, total: activo + enRiesgo + inactivo }
}

// "última actividad" (fecha ISO o null) -> texto corto para la lista de retención.
function formatUltimaActividad(value: string | null) {
  if (!value) return { label: 'Sin registro', days: null as number | null }
  const time = new Date(`${value}T00:00:00`).getTime()
  if (Number.isNaN(time)) return { label: value, days: null }
  const days = Math.max(0, Math.round((Date.now() - time) / DAY_MS))
  const label = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }).format(time).replace('.', '')
  return { label, days }
}

// Secciones con gráficas (recharts): se cargan en diferido para que el login y el
// Resumen no incluyan recharts en el bundle inicial.
const ParticipationSection = lazy(() => import('./sections/ParticipationSection'))
const ConversationsSection = lazy(() => import('./sections/ConversationsSection'))
const ResumenTrend = lazy(() => import('./sections/ResumenTrend'))
const EventsSection = lazy(() => import('./sections/EventsSection'))
const QualitySection = lazy(() => import('./sections/QualitySection'))

const TOKEN_KEY = 'community360_access_token'
const INITIAL_RISK_PATH = '/datos/usuarios?estatus=en_riesgo&orden=fecha_ingreso&limit=25&offset=0'

function Login({ onLogin }: { onLogin: (token: string) => void }) {
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    // Render puede arrancar mientras el usuario llena el formulario.
    void fetch(`${API_URL}/health`, { cache: 'no-store', signal: controller.signal }).catch(() => {})
    return () => controller.abort()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, password }),
        signal: AbortSignal.timeout(15_000),
      })
      if (response.status === 401) throw new Error('Usuario o contraseña incorrectos')
      if (!response.ok) throw new Error('No se pudo iniciar sesión. Revisa tu conexión e inténtalo de nuevo.')
      const data: { access_token: string; token_type: string; rol: string } = await response.json()
      localStorage.setItem(TOKEN_KEY, data.access_token)
      onLogin(data.access_token)
    } catch (reason) {
      // Un TypeError aquí significa que el navegador no pudo siquiera llegar al
      // servidor (red caída, CORS o arranque en frío). Mostramos un mensaje claro
      // en español en vez del crudo "Failed to fetch".
      const message = reason instanceof DOMException && ['TimeoutError', 'AbortError'].includes(reason.name)
        ? 'El servidor tardó demasiado en responder. Espera unos segundos e inténtalo de nuevo.'
        : reason instanceof TypeError
        ? 'No se pudo conectar con el servidor. Puede estar iniciando; espera unos segundos e inténtalo de nuevo.'
        : reason instanceof Error ? reason.message : 'No se pudo conectar. Inténtalo de nuevo.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return <main className="login-shell min-h-screen px-4 py-8 sm:px-6">
    <div className="login-frame">
      <section className="login-story" aria-label="Acerca de Community 360">
        <div className="login-brand"><span className="login-brand-mark"><Activity size={19} /></span><span>Community <strong>360</strong></span></div>
        <div className="login-story-body"><p className="login-story-label">Panel de la comunidad</p><h1>Entiende lo que ocurre en tu comunidad.</h1><p>Participación, conversaciones y calidad de los datos en una sola vista para tomar mejores decisiones.</p><div className="login-story-topics"><span>Participación</span><span>Conversaciones</span><span>Eventos</span></div></div>
        <p className="login-story-foot">Indicadores basados en los registros disponibles.</p>
      </section>
      <section className="login-form-panel" aria-labelledby="login-title">
        <div className="login-form-content">
          <Badge tone="slate">Acceso de administración</Badge><h2 id="login-title" className="mt-5 text-2xl font-semibold">Inicia sesión</h2><p className="mt-2 text-sm leading-6 text-slate-400">Consulta la actividad y las métricas de tu comunidad.</p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            <label className="block text-sm font-medium text-slate-300">Usuario
              <input autoComplete="username" required value={usuario} onChange={e => setUsuario(e.target.value)} className="mt-2 block w-full rounded-lg px-3.5 py-3" placeholder="Tu usuario" />
            </label>
            <label className="block text-sm font-medium text-slate-300">Contraseña
              <input autoComplete="current-password" required type="password" value={password} onChange={e => setPassword(e.target.value)} className="mt-2 block w-full rounded-lg px-3.5 py-3" placeholder="Tu contraseña" />
            </label>
            {error && <p role="alert" className="login-error rounded-lg px-3.5 py-3 text-sm">{error}</p>}
            <Button type="submit" disabled={loading}>{loading ? 'Conectando…' : 'Entrar'}<ArrowUpRight size={16} /></Button>
          </form>
          <div className="login-secure mt-7 flex items-center gap-2 pt-5 text-xs"><LockKeyhole size={14} /> Acceso seguro</div>
        </div>
      </section>
    </div>
  </main>
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return reduced
}

type UserProfile = { id_usuario: string; alias: string; rango_edad: string; interes_principal: string; plataforma_principal: string; es_artista: boolean; estatus: string; consentimiento_datos: boolean; ultima_actividad: string | null; pais: string }

// Modal de perfil de usuario, reutilizado por Interacciones y por Retención.
// Hace su propia carga y gestiona el foco; al cerrarse devuelve el foco al
// elemento que lo abrió (la fila activa en el momento de abrir).
function UserProfileModal({ userId, token, onClose }: { userId: string; token: string; onClose: () => void }) {
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [recent, setRecent] = useState<Interaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setProfile(null)
    setRecent([])
    apiFetch<{ perfil: UserProfile; interacciones: Interaction[] }>(`/datos/usuario/${encodeURIComponent(userId)}`, token)
      .then(result => { if (active) { setProfile(result.perfil); setRecent(result.interacciones) } })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'No se pudo cargar el perfil.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token, userId])

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
      if (event.key === 'Tab') { event.preventDefault(); closeRef.current?.focus() }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      previouslyFocused?.focus()
    }
  }, [])

  const ultima = formatUltimaActividad(profile?.ultima_actividad ?? null)
  return <div className="interaction-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="interaction-detail-panel" role="dialog" aria-modal="true" aria-labelledby="interaction-detail-title">
      <div className="interaction-detail-heading"><div><p className="text-xs font-semibold uppercase tracking-wider text-amber-300">Perfil de usuario</p><h2 id="interaction-detail-title" className="mt-1 text-xl font-semibold text-white">{profile?.alias || userId}</h2></div><button ref={closeRef} type="button" className="interaction-close" onClick={onClose}>Cerrar</button></div>
      {loading && <p role="status" className="py-8 text-sm text-slate-400">Cargando perfil…</p>}
      {error && <p role="alert" className="py-5 text-sm text-red-300">{error}</p>}
      {profile && <><dl className="interaction-profile-grid">{[['Alias', profile.alias], ['País', profile.pais], ['Rango de edad', profile.rango_edad], ['Interés principal', profile.interes_principal], ['Plataforma principal', profile.plataforma_principal], ['Artista', profile.es_artista ? 'Sí' : 'No'], ['Estatus', profile.estatus], ['Última actividad', ultima.label], ['Consentimiento de datos', profile.consentimiento_datos ? 'Sí' : 'No']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl><div className="interaction-recent"><h3 className="mb-3 text-sm font-semibold text-slate-100">Interacciones recientes</h3>{recent.length ? <ul className="space-y-2">{recent.map(item => <li key={item.id_interaccion} className="interaction-recent-item"><div><p className="text-sm text-slate-200">{item.tema || 'Sin tema'}</p><p className="mt-1 text-xs text-slate-500">{item.fecha_hora ? new Date(item.fecha_hora).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : 'Fecha no disponible'} · {item.canal}</p></div><span className="font-code text-xs text-amber-300">{item.sentimiento === null ? 'Sin valoración' : item.sentimiento.toFixed(3)}</span></li>)}</ul> : <p className="text-sm text-slate-500">Sin interacciones recientes.</p>}</div></>}
    </section>
  </div>
}

const RETENTION_TONES = {
  emerald: 'retention-tone-active',
  amber: 'retention-tone-risk',
  rose: 'retention-tone-inactive',
} as const

function RetentionSection({ token, statuses, format }: { token: string; statuses: EstatusRow[] | null; format: Intl.NumberFormat }) {
  const [rows, setRows] = useState<UsuarioRow[]>(() => getPrefetchedData<{ total: number; datos: UsuarioRow[] }>(INITIAL_RISK_PATH, token)?.datos ?? [])
  const [loading, setLoading] = useState(() => !getPrefetchedData(INITIAL_RISK_PATH, token))
  const [error, setError] = useState('')
  const [selectedUser, setSelectedUser] = useState<string | null>(null)
  const retention = useMemo(() => statuses && computeRetention(statuses), [statuses])
  const [grupo, setGrupo] = useState<'activo' | 'en_riesgo' | 'inactivo'>('en_riesgo')
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [interest, setInterest] = useState('')
  const [interestOptions, setInterestOptions] = useState<string[]>(() => getPrefetchedData<{ por_interes: { interes: string }[] }>('/dashboard/eventos', token)?.por_interes.map(row => row.interes).filter(value => value && value !== '(sin dato)') ?? [])
  const [offset, setOffset] = useState(0)
  const [limit, setLimit] = useState(25)
  const [total, setTotal] = useState(() => getPrefetchedData<{ total: number; datos: UsuarioRow[] }>(INITIAL_RISK_PATH, token)?.total ?? 0)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 350)
    return () => window.clearTimeout(timer)
  }, [query])
  useEffect(() => {
    let active = true
    apiFetch<{ por_interes: { interes: string }[] }>('/dashboard/eventos', token)
      .then(result => { if (active) setInterestOptions(result.por_interes.map(row => row.interes).filter(value => value && value !== '(sin dato)')) })
      .catch(() => {})
    return () => { active = false }
  }, [token])

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ estatus: grupo, orden: 'fecha_ingreso', limit: String(limit), offset: String(offset) })
    if (debouncedQuery) params.set('q', debouncedQuery)
    if (interest) params.set('interes', interest)
    const path = `/datos/usuarios?${params}`
    setLoading(!getPrefetchedData(path, token))
    setError('')
    apiFetch<{ total: number; datos: UsuarioRow[] }>(path, token)
      .then(result => { if (active) { setRows(result.datos); setTotal(result.total) } })
      .catch(reason => { if (active) { setRows([]); setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los usuarios.') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token, grupo, debouncedQuery, interest, offset, limit])

  const pills = [
    { key: 'activo', label: 'Activos', value: retention?.activo, tone: 'emerald' as const, hint: 'Clasificados como activos en la fuente' },
    { key: 'en_riesgo', label: 'En riesgo', value: retention?.enRiesgo, tone: 'amber' as const, hint: 'Prioridad de revisión según la fuente' },
    { key: 'inactivo', label: 'Inactivos', value: retention?.inactivo, tone: 'rose' as const, hint: 'Clasificados como inactivos en la fuente' },
  ]

  return <div className="retention-section space-y-4">
    <div className="dashboard-intro mb-1"><p className="section-eyebrow text-sm text-emerald-300">COMMUNITY 360 <span aria-hidden="true">/</span> RETENCIÓN</p><h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Seguimiento de usuarios</h2><p className="mt-2 text-sm text-slate-400">Revisa primero el grupo en riesgo y su última actividad. Los estados provienen del archivo importado; no se recalculan al registrar interacciones.</p><p className="data-note mt-3">«En riesgo» es una clasificación del archivo de origen para priorizar una revisión; no predice que la persona vaya a abandonar la comunidad.</p></div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {pills.map(pill => <button key={pill.key} type="button" onClick={() => { setGrupo(pill.key as 'activo' | 'en_riesgo' | 'inactivo'); setOffset(0) }} aria-pressed={grupo === pill.key} className={`retention-card rounded-2xl border p-5 text-left ${RETENTION_TONES[pill.tone]}`}><p className="text-sm font-medium">{pill.label}</p><p className="mt-3 font-code text-3xl font-semibold tracking-tight">{pill.value === undefined ? '—' : format.format(pill.value)}</p><p className="mt-2 text-xs">{pill.hint}</p></button>)}
    </div>
    <Card className="flex flex-wrap gap-3 p-4"><label className="text-xs text-slate-300">Buscar alias o ID<input className="interaction-filter-control" type="search" value={query} onChange={e => { setQuery(e.target.value); setOffset(0) }} placeholder="Alias o ID" /></label><label className="text-xs text-slate-300">Interés<select className="interaction-filter-control" value={interest} onChange={e => { setInterest(e.target.value); setOffset(0) }}><option value="">Todos</option>{interestOptions.map(item => <option key={item}>{item}</option>)}</select></label><label className="text-xs text-slate-300">Por página<select className="interaction-filter-control" value={limit} onChange={e => { setLimit(Number(e.target.value)); setOffset(0) }}><option value={25}>25</option><option value={50}>50</option></select></label></Card>
    {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200">{error}</div>}
    <Card className="data-table-card overflow-hidden">
      <div className="interaction-card-heading flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <div><h3 className="text-sm font-semibold text-slate-100">Usuarios · {pills.find(pill => pill.key === grupo)?.label ?? ''}</h3><p className="mt-1 text-xs text-slate-500">Ordenados por fecha de ingreso, sin fecha al final. {!loading && !error && `Se muestran ${rows.length} de ${format.format(total)} resultados.`} Selecciona una fila para ver el perfil.</p></div>
        <Badge tone="amber">{loading ? 'Cargando' : `${format.format(total)} resultados`}</Badge>
      </div>
      <div className="table-scroll overflow-x-auto"><table className="w-full min-w-[720px] border-collapse text-left text-sm"><thead className="border-y border-slate-800 bg-slate-900/40 text-xs text-slate-500"><tr>{['Usuario', 'Última actividad', 'Rango de edad', 'Interés', 'Plataforma'].map(item => <th key={item} className="px-5 py-3 font-medium">{item}</th>)}</tr></thead><tbody className="divide-y divide-slate-800/70">{rows.map(item => {
        const ultima = formatUltimaActividad(item.ultima_actividad)
        return <tr key={item.id_usuario} tabIndex={0} onClick={() => setSelectedUser(item.id_usuario)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedUser(item.id_usuario) } }} aria-label={`Ver perfil de ${item.alias || item.id_usuario}`} className="interaction-row"><td className="px-5 py-3.5 text-slate-200">{item.alias || item.id_usuario}</td><td className="whitespace-nowrap px-5 py-3.5 text-slate-400"><span className="font-code text-xs text-slate-300">{ultima.label}</span>{ultima.days !== null && <span className="ml-2 text-xs text-slate-500">hace {ultima.days} d</span>}</td><td className="px-5 py-3.5 text-slate-400">{item.rango_edad || '—'}</td><td className="px-5 py-3.5 text-slate-400">{item.interes_principal || '—'}</td><td className="px-5 py-3.5 text-slate-400">{item.plataforma_principal || '—'}</td></tr>
      })}</tbody></table>
        {!loading && !error && rows.length === 0 && <div className="px-5 py-10 text-center text-sm text-slate-400">No hay usuarios en este grupo.</div>}
        {loading && <div role="status" className="px-5 py-5 text-center text-sm text-slate-500">Cargando usuarios…</div>}
      </div>
      <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3 text-xs text-slate-300"><span>Página {Math.floor(offset / limit) + 1} de {Math.max(1, Math.ceil(total / limit))}</span><div className="flex gap-2"><Button variant="ghost" disabled={offset === 0 || loading} onClick={() => setOffset(x => Math.max(0, x - limit))}>Anterior</Button><Button variant="ghost" disabled={offset + limit >= total || loading} onClick={() => setOffset(x => x + limit)}>Siguiente</Button></div></div>
    </Card>
    {selectedUser && <UserProfileModal userId={selectedUser} token={token} onClose={() => setSelectedUser(null)} />}
  </div>
}

function Dashboard({ token, onLogout }: { token: string; onLogout: () => void }) {
  type Section = 'resumen' | 'participacion' | 'retencion' | 'moderacion' | 'eventos' | 'calidad'
  const sectionFromHash = (): Section => {
    const value = window.location.hash.slice(1)
    if (value === 'conversaciones') return 'moderacion'
    if (value === 'miembros') return 'retencion'
    return (['resumen', 'participacion', 'retencion', 'moderacion', 'eventos', 'calidad'] as const).find(x => x === value) ?? 'resumen'
  }
  const [data, setData] = useState<DashboardPayload | null>(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [waking, setWaking] = useState(false)
  const [activeSection, setActiveSection] = useState<Section>(sectionFromHash)
  const [showNegativeTopics, setShowNegativeTopics] = useState(false)
  const [conversationJump, setConversationJump] = useState<{ channel: string; from: string; to: string } | null>(null)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    const logout = () => onLogout()
    window.addEventListener('auth:expired', logout)
    return () => window.removeEventListener('auth:expired', logout)
  }, [onLogout])
  useEffect(() => {
    const navigate = () => setActiveSection(sectionFromHash())
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  function navigate(section: Section, negativeTopics = false, preserveJump = false) {
    if (section === 'moderacion') { setShowNegativeTopics(negativeTopics); if (!preserveJump) setConversationJump(null) }
    setActiveSection(section)
    window.location.hash = section === 'moderacion' ? 'conversaciones' : section === 'retencion' ? 'miembros' : section
  }

  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined
    const start = Date.now()
    setError('')
    setWaking(false)

    async function cargar() {
      try {
        const init = { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]) }
        const [summary, statuses] = await Promise.all([
          apiFetch<{ diario: { fecha: string; total: number }[]; kpis: DashboardPayload['summary'] }>('/dashboard/v2/resumen', token, init),
          apiFetch<{ datos: EstatusRow[] }>('/dashboard/usuarios-por-estatus', token, init),
        ])
        if (controller.signal.aborted) return
        setData({ summary: summary.kpis, dates: summary.diario, statuses: statuses.datos })
        setWaking(false)
      } catch (reason) {
        if (controller.signal.aborted) return
        if ((reason as { code?: string })?.code === 'NETWORK' && Date.now() - start < 60_000) {
          setWaking(true)
          timer = window.setTimeout(cargar, 2500)
          return
        }
        setWaking(false)
        setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los datos.')
      }
    }
    void cargar()
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [token, reload])

  useEffect(() => {
    // El Resumen inicia sus consultas primero; poco después se preparan las
    // demás vistas en paralelo para acelerar un cambio temprano de sección.
    const timer = window.setTimeout(() => {
      for (const path of ['/dashboard/v2/participacion?', '/dashboard/v2/conversaciones?', '/dashboard/v2/eventos?', '/dashboard/calidad', INITIAL_RISK_PATH, '/dashboard/eventos', '/dashboard/explorar?agrupar_por=canal']) {
        void prefetchData(path, token).catch(() => {})
      }
      void Promise.allSettled([
        import('./sections/ParticipationSection'), import('./sections/ConversationsSection'),
        import('./sections/EventsSection'), import('./sections/QualitySection'),
      ])
    }, 300)
    return () => window.clearTimeout(timer)
  }, [token, reload])

  const format = useMemo(() => new Intl.NumberFormat('es-MX'), [])
  const summary = data?.summary
  const navGroups: { label: string; items: { id: typeof activeSection; label: string; icon: typeof Home }[] }[] = [
    { label: 'General', items: [
      { id: 'resumen' as const, label: 'Resumen', icon: Home },
    ] },
    { label: 'Comunidad', items: [
      { id: 'participacion' as const, label: 'Participación', icon: BarChart3 },
      { id: 'retencion' as const, label: 'Retención', icon: ShieldAlert },
      { id: 'moderacion' as const, label: 'Conversaciones', icon: AlertTriangle },
      { id: 'eventos' as const, label: 'Eventos', icon: CalendarDays },
    ] },
    { label: 'Sistema', items: [
      { id: 'calidad' as const, label: 'Calidad de datos', icon: Database },
    ] },
  ]
  const sections = navGroups.flatMap(group => group.items)
  const activity = useMemo(() => computeActivity(data?.dates ?? []), [data?.dates])
  const climate = { positivo: summary?.positivas ?? 0, neutral: summary?.neutrales ?? 0, negativo: summary?.negativas ?? 0, sinValoracion: summary?.sin_valoracion ?? 0, total: summary?.valoradas ?? 0, pctNeg: summary?.porcentaje_negativas ?? 0 }
  const retention = useMemo(() => computeRetention(data?.statuses ?? []), [data?.statuses])
  return <>
    <a href="#dashboard-main" className="skip-link">Saltar al contenido principal</a>
    <main id="dashboard-main" tabIndex={-1} className="dashboard-shell min-h-screen">
    <header className="dashboard-header sticky top-0 z-10 border-b">
      <div className="dashboard-header-inner mx-auto flex max-w-[1480px] items-center justify-between gap-3 px-4 sm:px-7 lg:px-9">
        <div className="flex items-center gap-2.5"><div className="brand-mark grid h-8 w-8 place-items-center rounded-xl"><Activity size={17} /></div><p className="text-sm font-semibold tracking-wide text-white">Community <span style={{ color: 'var(--accent)' }}>360</span></p></div>
        <div className="flex items-center gap-3"><Button variant="ghost" ariaLabel="Cerrar sesión" onClick={onLogout}><LogOut size={15} /><span className="hidden sm:inline">Cerrar sesión</span></Button></div>
      </div>
    </header>
    <div className="dashboard-layout">
    <aside className="dashboard-sidebar" aria-label="Navegación principal">
      <nav className="section-nav">
        {navGroups.map(group => <div key={group.label} className="sidebar-group">
          <p className="sidebar-label">{group.label}</p>
          {group.items.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => navigate(id)} aria-current={activeSection === id ? 'page' : undefined} className={`section-nav-item ${activeSection === id ? 'section-nav-active' : ''}`}><Icon className="nav-icon" size={18} strokeWidth={1.8} /><span>{label}</span></button>)}
        </div>)}
      </nav><p className="sidebar-status">Datos históricos de la comunidad</p>
    </aside>
    <div className="dashboard-content px-4 py-7 sm:px-7 sm:py-9 lg:px-10">
      <section key={activeSection} className="section-panel" aria-label={sections.find(section => section.id === activeSection)?.label}>
      {activeSection === 'resumen' && <div className="dashboard-intro mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="section-eyebrow text-sm text-emerald-300">COMMUNITY 360 <span aria-hidden="true">/</span> RESUMEN</p><h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">La actividad de tu comunidad</h2><p className="mt-2 text-sm text-slate-400">Prioriza la revisión de usuarios y temas. Cada señal indica el alcance de sus datos.</p></div><Button variant="ghost" onClick={() => { clearPrefetchedData(); setReload(value => value + 1) }}>Actualizar datos</Button></div>}
      {(waking || (!data && !error)) && <p role="status" className="mb-5 text-sm text-slate-400">{waking ? 'Esperando respuesta del servidor…' : 'Cargando indicadores…'}</p>}
      {error && <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200"><span>{error}</span><button onClick={() => setReload(value => value + 1)} className="cursor-pointer font-semibold text-white underline underline-offset-4">Reintentar</button></div>}
      {activeSection === 'resumen' && <>
      <div className="signal-grid grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card style={{ '--stagger-index': 0 } as CSSProperties} className="signal-card signal-card-activity p-5">
          <div className="flex items-start justify-between"><div><p className="text-sm font-medium text-slate-200">Participantes</p><p className="mt-0.5 text-xs text-slate-500">30 días hasta el último registro</p></div><span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500/10 text-emerald-300"><Activity size={18} /></span></div>
          <p className="mt-4 font-code text-3xl font-medium tracking-tight text-white">{summary ? format.format(summary.participantes) : '—'}</p>
          <p className="mt-1 text-xs text-slate-500">personas con al menos una interacción</p><p className="mt-2 text-xs text-slate-400">{activity.period ?? 'Sin fechas registradas'}</p><p className="mt-2 text-xs text-slate-400">{data ? `${format.format(activity.current)} interacciones en el periodo` : 'Cargando interacciones…'}</p><button type="button" onClick={() => navigate('participacion')} className="signal-link mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:text-emerald-200">Ver participación <ArrowRight size={14} /></button>
        </Card>
        <Card style={{ '--stagger-index': 1 } as CSSProperties} className="signal-card signal-card-risk p-5">
          <div className="flex items-start justify-between"><div><p className="text-sm font-medium text-slate-200">Miembros en riesgo</p><p className="mt-0.5 text-xs text-slate-500">Estado registrado en la fuente</p></div><span className="grid h-9 w-9 place-items-center rounded-lg bg-amber-500/10 text-amber-300"><ShieldAlert size={18} /></span></div>
          <p className="mt-4 font-code text-3xl font-medium text-white">{data ? format.format(retention.enRiesgo) : '—'}</p><p className="mt-1 text-xs text-slate-400">de {data ? format.format(retention.total) : '—'} miembros importados</p>
          {data && retention.total > 0 && <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-slate-800" role="img" aria-label={`Activos ${retention.activo}, en riesgo ${retention.enRiesgo}, inactivos ${retention.inactivo}`}><span className="bg-emerald-500" style={{ width: `${100 * retention.activo / retention.total}%` }} /><span className="bg-amber-400" style={{ width: `${100 * retention.enRiesgo / retention.total}%` }} /><span className="bg-rose-500" style={{ width: `${100 * retention.inactivo / retention.total}%` }} /></div>}
          <p className="mt-2 text-xs text-slate-400">Activos {retention.activo} · Inactivos {retention.inactivo}</p><p className="mt-2 text-xs text-slate-500">Clasificación importada para revisión; no predice abandono.</p>
          <button type="button" onClick={() => navigate('retencion')} className="signal-link mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200">Ver usuarios en riesgo <ArrowRight size={14} /></button>
        </Card>
        <Card style={{ '--stagger-index': 2 } as CSSProperties} className="signal-card signal-card-climate p-5">
          <div className="flex items-start justify-between"><div><p className="text-sm font-medium text-slate-200">Interacciones negativas</p><p className="mt-0.5 text-xs text-slate-500">En el mismo periodo de 30 días</p></div><span className="grid h-9 w-9 place-items-center rounded-lg bg-rose-500/10 text-rose-300"><AlertTriangle size={18} /></span></div>
          <p className="mt-4 font-code text-3xl font-medium tracking-tight text-white">{data && climate.total > 0 ? `${climate.pctNeg.toFixed(1)}%` : '—'}</p>
          <p className="mt-1 text-xs text-slate-500">interacciones negativas entre las valoradas</p><p className="mt-2 text-xs text-slate-400">{climate.total > 0 ? `${format.format(climate.negativo)} de ${format.format(climate.total)} interacciones valoradas. Revisar el contenido antes de moderar.` : 'Sin interacciones valoradas para evaluar.'}</p><p className="mt-1 text-xs text-slate-400">Sin valoración: {data ? format.format(climate.sinValoracion) : '—'}</p>
          {data && climate.total > 0 && <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-slate-800" role="img" aria-label={`Positivas ${climate.positivo}, neutrales ${climate.neutral}, negativas ${climate.negativo}`}><span className="bg-emerald-500" style={{ width: `${(climate.positivo / climate.total) * 100}%` }} /><span className="bg-slate-500" style={{ width: `${(climate.neutral / climate.total) * 100}%` }} /><span className="bg-rose-500" style={{ width: `${(climate.negativo / climate.total) * 100}%` }} /></div>}
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500"><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />Positivas {data ? format.format(climate.positivo) : '—'}</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-500" />Neutrales {data ? format.format(climate.neutral) : '—'}</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" />Negativas {data ? format.format(climate.negativo) : '—'}</span></div>
          <button type="button" onClick={() => navigate('moderacion', true)} className="signal-link mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:text-emerald-200">Revisar temas negativos <ArrowRight size={14} /></button>
        </Card>
      </div>
      {data && <Suspense fallback={<ChartSkeleton title="Interacciones por día" hint="Actividad diaria en el historial registrado" order={3} reducedMotion={reducedMotion} />}><ResumenTrend dates={data.dates} reducedMotion={reducedMotion} /></Suspense>}
      {data && <p className="mt-3 text-xs text-slate-400">La serie incluye las interacciones cargadas. <button type="button" className="text-emerald-300 underline" onClick={() => navigate('calidad')}>Ver cobertura de la importación</button>.</p>}
      </>}
      {activeSection === 'participacion' && <Suspense fallback={<p role="status">Cargando Participación…</p>}><ParticipationSection token={token} reducedMotion={reducedMotion} onOpenRecords={(channel, from, to) => { setConversationJump({ channel, from, to }); navigate('moderacion', false, true) }} /></Suspense>}
      {activeSection === 'moderacion' && <Suspense fallback={<div className="grid min-h-[320px] place-items-center text-sm text-slate-500">Cargando…</div>}><ConversationsSection token={token} reducedMotion={reducedMotion} initialNegative={showNegativeTopics} jump={conversationJump} /></Suspense>}
      {activeSection === 'retencion' && <RetentionSection token={token} statuses={data?.statuses ?? null} format={format} />}
      {activeSection === 'eventos' && <Suspense fallback={<div className="grid min-h-[320px] place-items-center text-sm text-slate-500">Cargando…</div>}><EventsSection token={token} reducedMotion={reducedMotion} /></Suspense>}
      {activeSection === 'calidad' && <Suspense fallback={<div className="grid min-h-[320px] place-items-center text-sm text-slate-500">Cargando…</div>}><QualitySection token={token} reducedMotion={reducedMotion} /></Suspense>}
      <footer className="mt-8 flex items-center justify-between border-t border-slate-800/70 pt-4 text-xs text-slate-600"><span>COMMUNITY 360</span><span>Panel de gestión de comunidad</span></footer>
      </section>
    </div>
    </div>
    </main>
  </>
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const logout = useCallback(() => { clearPrefetchedData(); localStorage.removeItem(TOKEN_KEY); setToken(null) }, [])
  return token ? <Dashboard token={token} onLogout={logout} /> : <Login onLogin={setToken} />
}
