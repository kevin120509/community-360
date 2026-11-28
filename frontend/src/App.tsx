import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Activity, AlertTriangle, ArrowRight, ArrowUpRight, BarChart3, Home, LockKeyhole, LogOut, MessageSquareText, Pencil, Plus, ShieldAlert, SlidersHorizontal, Trash2, TrendingDown, TrendingUp, Users, Wifi, WifiOff } from 'lucide-react'
import { API_URL, apiFetch, apiSend, type EstatusRow, type Interaction, type Kpis, type SentimientoRow, type UsuarioRow, WS_URL } from './lib/api'
import { Badge, Button, Card, ChartSkeleton, QuickQuestionRow, type DashboardPayload, type ChartPayload, type DeviceOption } from './shared'

// --- Cálculos de las 3 señales del Resumen (puros, se derivan de los datos ya cargados) ---
const DAY_MS = 86_400_000

// Actividad del periodo: interacciones de los últimos 30 días (hasta la fecha más
// reciente registrada) y su variación contra los 30 días previos.
function computeActivity(dates: { fecha: string; total: number }[]) {
  if (!dates.length) return { current: 0, previous: 0, delta: null as number | null, period: null as string | null }
  const parsed = dates
    .map(row => ({ time: new Date(`${row.fecha}T00:00:00Z`).getTime(), total: row.total }))
    .filter(row => !Number.isNaN(row.time))
  if (!parsed.length) return { current: 0, previous: 0, delta: null, period: null }
  const maxTime = Math.max(...parsed.map(row => row.time))
  const startCurrent = maxTime - 29 * DAY_MS
  const startPrev = maxTime - 59 * DAY_MS
  let current = 0
  let previous = 0
  for (const row of parsed) {
    if (row.time >= startCurrent && row.time <= maxTime) current += row.total
    else if (row.time >= startPrev && row.time < startCurrent) previous += row.total
  }
  const delta = previous > 0 ? ((current - previous) / previous) * 100 : null
  const dateLabel = (time: number) => new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(time)
  return { current, previous, delta, period: `${dateLabel(startCurrent)} al ${dateLabel(maxTime)}` }
}

// Clima: reparto positivo/neutral/negativo y porcentaje de negativas.
function computeClimate(sentiment: SentimientoRow[]) {
  const by = (categoria: string) => sentiment.find(row => row.categoria === categoria)?.total ?? 0
  const positivo = by('positivo')
  const neutral = by('neutral')
  const negativo = by('negativo')
  const sinValoracion = by('sin_valoracion')
  const total = positivo + neutral + negativo
  return { positivo, neutral, negativo, sinValoracion, total, pctNeg: total ? (negativo / total) * 100 : 0 }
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
const ChartsPanel = lazy(() => import('./sections/ChartsPanel'))
const ExploreSection = lazy(() => import('./sections/ExploreSection'))

const TOKEN_KEY = 'community360_access_token'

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
      })
      if (response.status === 401) throw new Error('Usuario o contraseña incorrectos')
      if (!response.ok) throw new Error('No se pudo iniciar sesión. Revisa tu conexión e inténtalo de nuevo.')
      const data: { access_token: string; token_type: string; rol: string } = await response.json()
      localStorage.setItem(TOKEN_KEY, data.access_token)
      onLogin(data.access_token)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo conectar. Inténtalo de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return <main className="login-shell relative grid min-h-screen place-items-center overflow-hidden px-5 py-12">
    <div className="pointer-events-none absolute -right-40 -top-44 h-[32rem] w-[32rem] rounded-full border border-blue-900/30" />
    <div className="pointer-events-none absolute -right-24 -top-28 h-[24rem] w-[24rem] rounded-full border border-blue-900/25" />
    <div className="pointer-events-none absolute bottom-0 left-0 h-72 w-72 bg-blue-950/20 blur-3xl" />
    <div className="relative w-full max-w-md">
      <div className="mb-8 flex items-center gap-3">
        <div className="brand-mark grid h-11 w-11 place-items-center rounded-2xl border border-blue-400/30 bg-blue-500/10 text-blue-200"><Activity size={22} /></div>
        <div><p className="font-code text-xs text-blue-300">COMMUNITY</p><h1 className="text-xl font-semibold tracking-wide text-white">360</h1></div>
      </div>
      <Card className="login-card p-7 sm:p-9">
        <div className="mb-8"><Badge tone="slate">Panel de gestión</Badge><h2 className="mt-5 text-2xl font-semibold text-white">Inicia sesión</h2><p className="mt-2 text-sm leading-6 text-slate-400">Accede a las métricas y actividad de tu comunidad.</p></div>
        <form onSubmit={submit} className="space-y-5">
          <label className="block text-sm font-medium text-slate-300">Usuario
            <input autoComplete="username" required value={usuario} onChange={e => setUsuario(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-700 bg-[#080d18] px-3.5 py-3 text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20" placeholder="Tu usuario" />
          </label>
          <label className="block text-sm font-medium text-slate-300">Contraseña
            <input autoComplete="current-password" required type="password" value={password} onChange={e => setPassword(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-700 bg-[#080d18] px-3.5 py-3 text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20" placeholder="Tu contraseña" />
          </label>
          {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-950/30 px-3.5 py-3 text-sm text-red-300">{error}</p>}
          <Button type="submit" disabled={loading}>{loading ? 'Conectando…' : 'Entrar'}<ArrowUpRight size={16} /></Button>
        </form>
        <div className="mt-7 flex items-center gap-2 border-t border-slate-800 pt-5 text-xs text-slate-500"><LockKeyhole size={14} /> Acceso seguro</div>
      </Card>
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

function useCountUp(target: number, decimals: number, enabled: boolean, reducedMotion: boolean, played: { current: boolean }) {
  const [value, setValue] = useState(reducedMotion || !enabled || played.current ? target : 0)
  useEffect(() => {
    if (!enabled || reducedMotion) { setValue(target); return }
    if (played.current) { setValue(target); return }
    played.current = true
    let frame = 0
    let start: number | null = null
    const initial = 0
    const duration = 900
    const tick = (now: number) => {
      if (start === null) start = now
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - (1 - progress) ** 3
      setValue(initial + (target - initial) * eased)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, enabled, reducedMotion, played])
  return Number(value.toFixed(decimals))
}

function Metric({ title, value, detail, icon, accent = 'blue', loading = false, order = 0, reducedMotion = false, played }: { title: string; value: number | null; detail: string; icon: ReactNode; accent?: 'blue' | 'amber'; loading?: boolean; order?: number; reducedMotion?: boolean; played: { current: boolean } }) {
  const animated = useCountUp(value ?? 0, title === 'Sentimiento promedio' ? 3 : title === 'Permiso de datos' ? 1 : 0, value !== null, reducedMotion, played)
  const shown = value === null ? '—' : title === 'Permiso de datos' ? `${animated.toFixed(1)}%` : title === 'Sentimiento promedio' ? animated.toFixed(3) : new Intl.NumberFormat('es-MX').format(animated)
  return <Card style={{ '--stagger-index': order } as CSSProperties} className={`metric-card p-5 transition-colors duration-200 hover:border-slate-700 ${loading ? 'skeleton-card' : 'reveal-card'}`}>
    <div className="flex items-start justify-between"><p className="text-sm text-slate-400">{title}</p><span className={`grid h-9 w-9 place-items-center rounded-lg ${accent === 'blue' ? 'bg-blue-500/10 text-blue-300' : 'bg-amber-500/10 text-amber-300'}`}>{icon}</span></div>
    <p className={`mt-5 font-code text-3xl font-medium tracking-tight text-white ${loading ? 'skeleton-line skeleton-number' : ''}`}>{loading ? '' : shown}</p><p className={`mt-2 text-xs text-slate-500 ${loading ? 'skeleton-line skeleton-detail' : ''}`}>{loading ? '' : detail}</p>
  </Card>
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

// --- CRUD de interacciones (Fase 5): crear, editar y borrar desde la pantalla. ---
// El backend ya expone POST/PUT/DELETE /datos/interacciones; aquí solo se operan.
const SENTIMIENTO_OPCIONES = [
  { value: 'sin_valoracion', label: 'Sin valoración', num: null },
  { value: 'positivo', label: 'Positivo (a gusto)', num: 0.5 },
  { value: 'neutral', label: 'Neutral', num: 0 },
  { value: 'negativo', label: 'Negativo (queja)', num: -0.5 },
] as const

function bucketSentimiento(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return 'sin_valoracion'
  if (valor > 0.15) return 'positivo'
  if (valor < -0.15) return 'negativo'
  return 'neutral'
}

function fechaParaInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function InteractionFormModal({ token, mode, initial, deviceOptions, suggestions, onClose, onSaved }: {
  token: string
  mode: 'crear' | 'editar'
  initial: Interaction | null
  deviceOptions: DeviceOption[]
  suggestions: { canal: string[]; tipo: string[]; tema: string[]; idioma: string[] }
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const [idUsuario, setIdUsuario] = useState(initial ? String(initial.id_usuario) : '')
  const [canal, setCanal] = useState(initial?.canal ?? '')
  const [tipo, setTipo] = useState(initial?.tipo ?? '')
  const [tema, setTema] = useState(initial?.tema ?? '')
  const [idioma, setIdioma] = useState(initial?.idioma ?? '')
  const [dispositivo, setDispositivo] = useState(initial?.dispositivo ?? '')
  const [texto, setTexto] = useState('')
  const initialBucket = bucketSentimiento(initial?.sentimiento)
  const [sentimiento, setSentimiento] = useState(initialBucket)
  const [reacciones, setReacciones] = useState(initial ? String(initial.reacciones_recibidas) : '0')
  const [fecha, setFecha] = useState(initial ? fechaParaInput(initial.fecha_hora) : '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const closeRef = useRef<HTMLButtonElement>(null)
  const savingRef = useRef(false)
  savingRef.current = saving
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape' && !savingRef.current) onCloseRef.current() }
    window.addEventListener('keydown', handleKeyDown)
    return () => { window.removeEventListener('keydown', handleKeyDown); previouslyFocused?.focus() }
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (mode === 'crear' && !idUsuario.trim()) { setError('Escribe el ID del usuario (debe existir en el padrón).'); return }
    const numSent = SENTIMIENTO_OPCIONES.find(option => option.value === sentimiento)?.num ?? null
    setSaving(true)
    try {
      if (mode === 'crear') {
        const body: Record<string, unknown> = {
          id_usuario: idUsuario.trim(),
          canal: canal.trim() || null,
          tipo: tipo.trim() || null,
          tema: tema.trim() || null,
          idioma: idioma.trim() || null,
          dispositivo: dispositivo.trim() || null,
          texto: texto.trim() || null,
          sentimiento: numSent,
          reacciones_recibidas: Number(reacciones) || 0,
        }
        if (fecha) body.fecha_hora = fecha
        await apiSend('/datos/interacciones', token, 'POST', body)
        onSaved('Interacción creada.')
      } else if (initial) {
        const body: Record<string, unknown> = {
          canal: canal.trim() || null,
          tipo: tipo.trim() || null,
          tema: tema.trim() || null,
          idioma: idioma.trim() || null,
          dispositivo: dispositivo.trim() || null,
          reacciones_recibidas: Number(reacciones) || 0,
        }
        if (texto.trim()) body.texto = texto.trim()
        if (fecha) body.fecha_hora = fecha
        if (sentimiento !== initialBucket) body.sentimiento = numSent
        await apiSend(`/datos/interacciones/${encodeURIComponent(String(initial.id_interaccion))}`, token, 'PUT', body)
        onSaved('Interacción actualizada.')
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar.')
      setSaving(false)
    }
  }

  const field = 'interaction-filter-control w-full'
  return <div className="interaction-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !saving) onClose() }}>
    <section className="interaction-detail-panel" role="dialog" aria-modal="true" aria-labelledby="interaction-form-title">
      <div className="interaction-detail-heading"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-300">{mode === 'crear' ? 'Nueva interacción' : 'Editar interacción'}</p><h2 id="interaction-form-title" className="mt-1 text-xl font-semibold text-white">{mode === 'crear' ? 'Registrar una conversación' : `Interacción ${initial?.id_interaccion ?? ''}`}</h2></div><button ref={closeRef} type="button" className="interaction-close" onClick={onClose} disabled={saving}>Cerrar</button></div>
      <form onSubmit={submit} className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2">Usuario (ID){mode === 'crear' && <span className="text-slate-500"> — debe existir; copia un ID de la tabla</span>}<input className={field} value={idUsuario} onChange={event => setIdUsuario(event.target.value)} disabled={mode === 'editar'} placeholder="p. ej. U-00042" /></label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">Canal<input className={field} list="sugef-canal" value={canal} onChange={event => setCanal(event.target.value)} placeholder="App, Web…" /></label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">Tipo<input className={field} list="sugef-tipo" value={tipo} onChange={event => setTipo(event.target.value)} placeholder="Mensaje, reacción…" /></label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">Tema<input className={field} list="sugef-tema" value={tema} onChange={event => setTema(event.target.value)} placeholder="Tema de la conversación" /></label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">Idioma<input className={field} list="sugef-idioma" value={idioma} onChange={event => setIdioma(event.target.value)} placeholder="Español…" /></label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">Dispositivo<select className={field} value={dispositivo} onChange={event => setDispositivo(event.target.value)}><option value="">Sin especificar</option>{deviceOptions.map(option => <option key={String(option.id_dispositivo)} value={option.nombre}>{option.nombre}</option>)}</select></label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">Ánimo (sentimiento)<select className={field} value={sentimiento} onChange={event => setSentimiento(event.target.value)}>{SENTIMIENTO_OPCIONES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">Reacciones<input className={field} type="number" min={0} value={reacciones} onChange={event => setReacciones(event.target.value)} /></label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">Fecha y hora{mode === 'crear' && <span className="text-slate-500"> — vacío = ahora</span>}<input className={field} type="datetime-local" value={fecha} onChange={event => setFecha(event.target.value)} /></label>
        <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2">Texto (opcional)<textarea className={field} rows={2} value={texto} onChange={event => setTexto(event.target.value)} placeholder={mode === 'editar' ? 'Déjalo vacío para no cambiar el texto' : 'Contenido de la conversación'} /></label>
        {error && <p role="alert" className="text-sm text-rose-300 sm:col-span-2">{error}</p>}
        <div className="mt-1 flex justify-end gap-2 sm:col-span-2"><Button variant="ghost" onClick={onClose} disabled={saving}>Cancelar</Button><Button type="submit" disabled={saving}>{saving ? 'Guardando…' : mode === 'crear' ? 'Crear' : 'Guardar cambios'}</Button></div>
      </form>
      <datalist id="sugef-canal">{suggestions.canal.map(value => <option key={value} value={value} />)}</datalist>
      <datalist id="sugef-tipo">{suggestions.tipo.map(value => <option key={value} value={value} />)}</datalist>
      <datalist id="sugef-tema">{suggestions.tema.map(value => <option key={value} value={value} />)}</datalist>
      <datalist id="sugef-idioma">{suggestions.idioma.map(value => <option key={value} value={value} />)}</datalist>
    </section>
  </div>
}

function ConfirmDeleteModal({ interaction, token, onClose, onDeleted }: { interaction: Interaction; token: string; onClose: () => void; onDeleted: (message: string) => void }) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { closeRef.current?.focus() }, [])
  async function confirm() {
    setError('')
    setDeleting(true)
    try {
      await apiSend(`/datos/interacciones/${encodeURIComponent(String(interaction.id_interaccion))}`, token, 'DELETE')
      onDeleted('Interacción eliminada.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo eliminar.')
      setDeleting(false)
    }
  }
  return <div className="interaction-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !deleting) onClose() }}>
    <section className="interaction-detail-panel" role="alertdialog" aria-modal="true" aria-labelledby="confirm-delete-title" style={{ maxWidth: '28rem' }}>
      <h2 id="confirm-delete-title" className="text-lg font-semibold text-white">Eliminar interacción</h2>
      <p className="mt-2 text-sm text-slate-400">Se borrará la interacción <span className="font-code text-slate-200">{String(interaction.id_interaccion)}</span>{interaction.tema ? ` sobre «${interaction.tema}»` : ''}. Esta acción no se puede deshacer.</p>
      {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
      <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={onClose} disabled={deleting}>Cancelar</Button><button ref={closeRef} type="button" onClick={confirm} disabled={deleting} className="ui-button inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50">{deleting ? 'Eliminando…' : 'Eliminar'}</button></div>
    </section>
  </div>
}

function InteractionsSection({ token, format, onChanged }: { token: string; format: Intl.NumberFormat; onChanged: () => void }) {
  const [devices, setDevices] = useState<DeviceOption[]>([])
  const [rows, setRows] = useState<Interaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [device, setDevice] = useState('')
  const [sentiment, setSentiment] = useState('')
  const [topic, setTopic] = useState('')
  const [debouncedTopic, setDebouncedTopic] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [selectedUser, setSelectedUser] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [formMode, setFormMode] = useState<'crear' | 'editar'>('crear')
  const [formInitial, setFormInitial] = useState<Interaction | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Interaction | null>(null)
  const [note, setNote] = useState('')
  const suggestions = useMemo(() => ({
    canal: Array.from(new Set(rows.map(row => row.canal).filter(Boolean))),
    tipo: Array.from(new Set(rows.map(row => row.tipo).filter(Boolean))),
    tema: Array.from(new Set(rows.map(row => row.tema).filter(Boolean))),
    idioma: Array.from(new Set(rows.map(row => row.idioma).filter(Boolean))),
  }), [rows])
  useEffect(() => {
    if (!note) return
    const timer = window.setTimeout(() => setNote(''), 4000)
    return () => window.clearTimeout(timer)
  }, [note])
  function openCreate() { setFormMode('crear'); setFormInitial(null); setFormOpen(true) }
  function openEdit(item: Interaction) { setFormMode('editar'); setFormInitial(item); setFormOpen(true) }
  function handleSaved(message: string) { setFormOpen(false); setPendingDelete(null); setReloadKey(key => key + 1); setNote(message); onChanged() }

  useEffect(() => {
    let active = true
    apiFetch<{ datos: DeviceOption[] }>('/datos/dispositivos', token)
      .then(result => { if (active) setDevices(result.datos) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los dispositivos.') })
    return () => { active = false }
  }, [token])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedTopic(topic.trim()), 400)
    return () => window.clearTimeout(timer)
  }, [topic])

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ limit: '100' })
    if (device) params.set('dispositivo', device)
    if (sentiment) params.set('sentimiento', sentiment)
    if (debouncedTopic) params.set('tema', debouncedTopic)
    if (from) params.set('desde', from)
    if (to) params.set('hasta', to)
    setLoading(true)
    setError('')
    apiFetch<{ total: number; limit: number; offset: number; datos: Interaction[] }>(`/datos/interacciones?${params.toString()}`, token)
      .then(result => { if (active) setRows(result.datos) })
      .catch(reason => { if (active) { setRows([]); setError(reason instanceof Error ? reason.message : 'No se pudieron cargar las interacciones.') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token, device, sentiment, debouncedTopic, from, to, reloadKey])

  function clearFilters() {
    setDevice('')
    setSentiment('')
    setTopic('')
    setDebouncedTopic('')
    setFrom('')
    setTo('')
  }

  function applyQuickFilter(next: { device?: string; sentiment?: string }) {
    setDevice(next.device ?? '')
    setSentiment(next.sentiment ?? '')
    setTopic('')
    setDebouncedTopic('')
    setFrom('')
    setTo('')
  }

  function exportCsv() {
    if (!rows.length) return
    const headers = ['ID interacción', 'Usuario', 'Fecha y hora', 'Canal', 'Tipo', 'Tema', 'Sentimiento', 'Idioma', 'Dispositivo', 'Reacciones']
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`
    const csv = [headers.join(','), ...rows.map(row => [row.id_interaccion, row.id_usuario, row.fecha_hora, row.canal, row.tipo, row.tema, row.sentimiento, row.idioma, row.dispositivo, row.reacciones_recibidas].map(escape).join(','))].join('\r\n')
    const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'interacciones.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  function openUser(userId: string | number) {
    setSelectedUser(String(userId))
  }

  const inputClass = 'interaction-filter-control'
  return <>
    <Card className="data-table-card overflow-hidden">
      <div className="interaction-card-heading flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <div><h2 className="text-sm font-semibold text-slate-100">Últimas interacciones</h2><p className="mt-1 text-xs text-slate-500">Filtra las interacciones y selecciona una fila para ver el perfil</p></div>
        <div className="flex items-center gap-2"><Badge>{loading ? 'Cargando' : `${rows.length} interacciones`}</Badge><Button onClick={openCreate} ariaLabel="Nueva interacción"><Plus size={16} />Nueva</Button></div>
      </div>
      <QuickQuestionRow label="Atajos:" items={[
        { text: 'Todas', active: !device && !sentiment && !topic && !from && !to, onClick: () => applyQuickFilter({}) },
        { text: 'Positivas', active: sentiment === 'positivo' && !device && !topic && !from && !to, onClick: () => applyQuickFilter({ sentiment: 'positivo' }) },
        { text: 'Negativas', active: sentiment === 'negativo' && !device && !topic && !from && !to, onClick: () => applyQuickFilter({ sentiment: 'negativo' }) },
        { text: 'Android', active: device === 'Android' && !sentiment && !topic && !from && !to, onClick: () => applyQuickFilter({ device: 'Android' }) },
        { text: 'iOS', active: device === 'iOS' && !sentiment && !topic && !from && !to, onClick: () => applyQuickFilter({ device: 'iOS' }) },
      ]} />
      <div className="interaction-filters" aria-label="Filtros de interacciones">
        <label>Dispositivo<select className={inputClass} value={device} onChange={event => setDevice(event.target.value)}><option value="">Todos</option>{devices.map(item => <option key={item.id_dispositivo} value={item.nombre}>{item.nombre}</option>)}</select></label>
        <label>Sentimiento<select className={inputClass} value={sentiment} onChange={event => setSentiment(event.target.value)}><option value="">Todos</option><option value="positivo">Positivo</option><option value="neutral">Neutral</option><option value="sin_valoracion">Sin valoración</option><option value="negativo">Negativo</option></select></label>
        <label className="interaction-topic-filter">Tema<input className={inputClass} type="search" value={topic} onChange={event => setTopic(event.target.value)} placeholder="Buscar tema…" /></label>
        <label>Desde<input className={inputClass} type="date" value={from} onChange={event => setFrom(event.target.value)} /></label>
        <label>Hasta<input className={inputClass} type="date" value={to} onChange={event => setTo(event.target.value)} /></label>
        <div className="interaction-filter-actions"><Button variant="ghost" onClick={clearFilters}>Limpiar</Button><Button onClick={exportCsv} disabled={!rows.length}>Exportar CSV</Button></div>
      </div>
      {note && <p role="status" className="px-5 py-2 text-sm text-emerald-300">{note}</p>}
      {error && <p role="alert" className="px-5 py-3 text-sm text-red-300">{error}</p>}
      <div className="table-scroll overflow-x-auto"><table className="w-full min-w-[880px] border-collapse text-left text-sm"><thead className="border-y border-slate-800 bg-slate-900/40 text-xs text-slate-500"><tr>{['Fecha', 'Usuario', 'Canal', 'Tema', 'Dispositivo', 'Sentimiento', 'Reacciones', 'Acciones'].map(item => <th key={item} className="px-5 py-3 font-medium">{item}</th>)}</tr></thead><tbody className="divide-y divide-slate-800/70">{rows.map(item => <tr key={item.id_interaccion} tabIndex={0} onClick={() => openUser(item.id_usuario)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openUser(item.id_usuario) } }} aria-label={`Ver perfil de usuario ${item.id_usuario}`} className="interaction-row"><td className="whitespace-nowrap px-5 py-3.5 font-code text-xs text-slate-400">{item.fecha_hora ? new Date(item.fecha_hora).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : '—'}</td><td className="px-5 py-3.5 text-slate-300">{item.id_usuario}</td><td className="px-5 py-3.5"><Badge tone="slate">{item.canal}</Badge></td><td className="px-5 py-3.5 text-slate-300">{item.tema}</td><td className="px-5 py-3.5 text-slate-400">{item.dispositivo ?? '—'}</td><td className={`px-5 py-3.5 font-code text-xs ${item.sentimiento === null ? 'text-slate-400' : item.sentimiento >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>{item.sentimiento === null ? 'Sin valoración' : item.sentimiento.toFixed(3)}</td><td className="px-5 py-3.5 font-code text-xs text-slate-400">{format.format(item.reacciones_recibidas)}</td><td className="px-5 py-3.5"><div className="flex items-center gap-1.5"><button type="button" onClick={event => { event.stopPropagation(); openEdit(item) }} aria-label={`Editar interacción ${item.id_interaccion}`} className="rounded-md border border-slate-700 p-1.5 text-slate-300 transition-colors hover:border-blue-400 hover:text-blue-300"><Pencil size={14} /></button><button type="button" onClick={event => { event.stopPropagation(); setPendingDelete(item) }} aria-label={`Eliminar interacción ${item.id_interaccion}`} className="rounded-md border border-slate-700 p-1.5 text-slate-300 transition-colors hover:border-rose-400 hover:text-rose-300"><Trash2 size={14} /></button></div></td></tr>)}</tbody></table>
        {!loading && !error && rows.length === 0 && <div className="px-5 py-10 text-center text-sm text-slate-400">Sin resultados</div>}
        {loading && <div role="status" className="px-5 py-5 text-center text-sm text-slate-500">Cargando interacciones…</div>}
      </div>
    </Card>
    {formOpen && <InteractionFormModal token={token} mode={formMode} initial={formInitial} deviceOptions={devices} suggestions={suggestions} onClose={() => setFormOpen(false)} onSaved={handleSaved} />}
    {pendingDelete && <ConfirmDeleteModal interaction={pendingDelete} token={token} onClose={() => setPendingDelete(null)} onDeleted={handleSaved} />}
    {selectedUser && <UserProfileModal userId={selectedUser} token={token} onClose={() => setSelectedUser(null)} />}
  </>
}

const RETENTION_TONES = {
  emerald: 'border-emerald-500/25 bg-emerald-500/5 text-emerald-300',
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  rose: 'border-rose-500/25 bg-rose-500/5 text-rose-300',
} as const

function RetentionSection({ token, statuses, format }: { token: string; statuses: EstatusRow[] | null; format: Intl.NumberFormat }) {
  const [rows, setRows] = useState<UsuarioRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedUser, setSelectedUser] = useState<string | null>(null)
  const retention = useMemo(() => statuses && computeRetention(statuses), [statuses])
  const [grupo, setGrupo] = useState<'activo' | 'en_riesgo' | 'inactivo'>('en_riesgo')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    apiFetch<{ datos: UsuarioRow[] }>(`/datos/usuarios?estatus=${grupo}&orden=ultima_actividad&limit=100`, token)
      .then(result => { if (active) setRows(result.datos) })
      .catch(reason => { if (active) { setRows([]); setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los usuarios.') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token, grupo])

  const pills = [
    { key: 'activo', label: 'Activos', value: retention?.activo, tone: 'emerald' as const, hint: 'Clasificados como activos en la fuente' },
    { key: 'en_riesgo', label: 'En riesgo', value: retention?.enRiesgo, tone: 'amber' as const, hint: 'Prioridad de revisión según la fuente' },
    { key: 'inactivo', label: 'Inactivos', value: retention?.inactivo, tone: 'rose' as const, hint: 'Clasificados como inactivos en la fuente' },
  ]
  const grupoTotal = pills.find(pill => pill.key === grupo)?.value

  return <div className="retention-section space-y-4">
    <div className="dashboard-intro mb-1"><p className="section-eyebrow text-sm text-blue-300">COMMUNITY 360 <span aria-hidden="true">/</span> RETENCIÓN</p><h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Seguimiento de usuarios</h2><p className="mt-2 text-sm text-slate-400">Revisa primero el grupo en riesgo y su última actividad. Los estados provienen del archivo importado; no se recalculan al registrar interacciones.</p></div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {pills.map(pill => <button key={pill.key} type="button" onClick={() => setGrupo(pill.key as 'activo' | 'en_riesgo' | 'inactivo')} aria-pressed={grupo === pill.key} className={`reveal-card rounded-2xl border p-5 text-left transition-all ${RETENTION_TONES[pill.tone]} ${grupo === pill.key ? 'ring-2 ring-white/40' : 'opacity-75 hover:opacity-100'}`}><p className="text-sm font-medium opacity-90">{pill.label}</p><p className="mt-3 font-code text-3xl font-semibold tracking-tight text-white">{pill.value === undefined ? '—' : format.format(pill.value)}</p><p className="mt-2 text-xs opacity-80">{pill.hint}</p></button>)}
    </div>
    {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200">{error}</div>}
    <Card className="data-table-card overflow-hidden">
      <div className="interaction-card-heading flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <div><h3 className="text-sm font-semibold text-slate-100">Usuarios · {pills.find(pill => pill.key === grupo)?.label ?? ''}</h3><p className="mt-1 text-xs text-slate-500">Ordenados por ausencia (los que llevan más tiempo sin actividad, primero). {!loading && !error && `Se muestran ${rows.length}${grupoTotal === undefined ? '' : ` de ${format.format(grupoTotal)}`}.`} Selecciona una fila para ver el perfil.</p></div>
        <Badge tone="amber">{loading ? 'Cargando' : grupoTotal === undefined ? `${rows.length} mostrados` : `${format.format(grupoTotal)} usuarios`}</Badge>
      </div>
      <div className="table-scroll overflow-x-auto"><table className="w-full min-w-[720px] border-collapse text-left text-sm"><thead className="border-y border-slate-800 bg-slate-900/40 text-xs text-slate-500"><tr>{['Usuario', 'Última actividad', 'Rango de edad', 'Interés', 'Plataforma'].map(item => <th key={item} className="px-5 py-3 font-medium">{item}</th>)}</tr></thead><tbody className="divide-y divide-slate-800/70">{rows.map(item => {
        const ultima = formatUltimaActividad(item.ultima_actividad)
        return <tr key={item.id_usuario} tabIndex={0} onClick={() => setSelectedUser(item.id_usuario)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedUser(item.id_usuario) } }} aria-label={`Ver perfil de ${item.alias || item.id_usuario}`} className="interaction-row"><td className="px-5 py-3.5 text-slate-200">{item.alias || item.id_usuario}</td><td className="whitespace-nowrap px-5 py-3.5 text-slate-400"><span className="font-code text-xs text-slate-300">{ultima.label}</span>{ultima.days !== null && <span className="ml-2 text-xs text-slate-500">hace {ultima.days} d</span>}</td><td className="px-5 py-3.5 text-slate-400">{item.rango_edad || '—'}</td><td className="px-5 py-3.5 text-slate-400">{item.interes_principal || '—'}</td><td className="px-5 py-3.5 text-slate-400">{item.plataforma_principal || '—'}</td></tr>
      })}</tbody></table>
        {!loading && !error && rows.length === 0 && <div className="px-5 py-10 text-center text-sm text-slate-400">No hay usuarios en este grupo.</div>}
        {loading && <div role="status" className="px-5 py-5 text-center text-sm text-slate-500">Cargando usuarios…</div>}
      </div>
    </Card>
    {selectedUser && <UserProfileModal userId={selectedUser} token={token} onClose={() => setSelectedUser(null)} />}
  </div>
}

function Dashboard({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [data, setData] = useState<DashboardPayload | null>(null)
  const [error, setError] = useState('')
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const [connected, setConnected] = useState(false)
  const [reload, setReload] = useState(0)
  const [waking, setWaking] = useState(false)
  const [chartRequested, setChartRequested] = useState(false)
  const [charts, setCharts] = useState<ChartPayload | null>(null)
  const [chartError, setChartError] = useState('')
  const [chartReload, setChartReload] = useState(0)
  const [exploreSentiment, setExploreSentiment] = useState('')
  const [activeSection, setActiveSection] = useState<'resumen' | 'graficas' | 'tiempo-real' | 'interacciones' | 'explorar' | 'retencion'>('resumen')
  const retries = useRef(0)
  const countUpPlayed = useRef<Record<string, { current: boolean }>>({})
  const reducedMotion = useReducedMotion()
  const metricRef = (name: string) => countUpPlayed.current[name] ?? (countUpPlayed.current[name] = { current: false })

  useEffect(() => {
    const logout = () => onLogout()
    window.addEventListener('auth:expired', logout)
    return () => window.removeEventListener('auth:expired', logout)
  }, [onLogout])

  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined
    const start = Date.now()
    setError('')
    setWaking(false)

    async function cargar() {
      try {
        const init = { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]) }
        const [kpis, dates, sentiment, statuses] = await Promise.all([
          apiFetch<Kpis>('/dashboard/kpis', token, init),
          apiFetch<{ datos: { fecha: string; total: number }[] }>('/dashboard/interacciones-por-fecha', token, init),
          apiFetch<{ datos: SentimientoRow[] }>('/dashboard/sentimiento-distribucion', token, init),
          apiFetch<{ datos: EstatusRow[] }>('/dashboard/usuarios-por-estatus', token, init),
        ])
        if (controller.signal.aborted) return
        setData({ kpis, dates: dates.datos, sentiment: sentiment.datos, statuses: statuses.datos })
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

  const summaryReady = data !== null
  useEffect(() => {
    if (!chartRequested || !summaryReady) return
    const controller = new AbortController()
    const init = { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]) }
    setChartError('')
    void Promise.all([
      apiFetch<{ datos: ChartPayload['devices'] }>('/dashboard/interacciones-por-dispositivo', token, init),
      apiFetch<{ datos: ChartPayload['countries'] }>('/dashboard/usuarios-por-pais', token, init),
      apiFetch<{ datos: ChartPayload['topics'] }>('/dashboard/interacciones-por-tema', token, init),
      apiFetch<{ datos: ChartPayload['ages'] }>('/dashboard/usuarios-por-edad', token, init),
    ]).then(([devices, countries, topics, ages]) => {
      if (controller.signal.aborted) return
      setCharts({ devices: devices.datos, countries: countries.datos.slice(0, 10), topics: topics.datos.slice(0, 10), ages: ages.datos })
    }).catch(reason => {
      if (controller.signal.aborted) return
      setChartError(reason instanceof Error ? reason.message : 'No se pudieron cargar las gráficas.')
    })
    return () => controller.abort()
  }, [token, chartRequested, summaryReady, reload, chartReload])

  useEffect(() => {
    let socket: WebSocket | null = null
    let timer: number | undefined
    let active = true
    function connect() {
      if (!active) return
      socket = new WebSocket(`${WS_URL}/ws/metricas?token=${encodeURIComponent(token)}`)
      socket.onopen = () => { if (active) { setConnected(true); retries.current = 0 } }
      socket.onmessage = event => {
        if (!active) return
        try {
          const message = JSON.parse(event.data) as { tipo: string; datos?: Kpis }
          if (message.tipo === 'kpis' && message.datos) { setData(current => current ? { ...current, kpis: message.datos! } : current); setLastUpdate(new Date()) }
        } catch { /* Ignore malformed frames and keep the live channel open. */ }
      }
      socket.onclose = event => {
        if (!active) return
        setConnected(false)
        if (event.code === 1008) { onLogout(); return }
        const wait = Math.min(1000 * 2 ** retries.current, 12000)
        retries.current += 1
        timer = window.setTimeout(connect, wait)
      }
      socket.onerror = () => socket?.close()
    }
    connect()
    return () => { active = false; window.clearTimeout(timer); socket?.close() }
  }, [token, onLogout])

  const format = useMemo(() => new Intl.NumberFormat('es-MX'), [])
  const kpis = data?.kpis
  const sections = [
    { id: 'resumen' as const, label: 'Resumen', icon: Home },
    { id: 'graficas' as const, label: 'Gráficas', icon: BarChart3 },
    { id: 'tiempo-real' as const, label: 'Tiempo real', icon: Activity },
    { id: 'interacciones' as const, label: 'Interacciones', icon: MessageSquareText },
    { id: 'explorar' as const, label: 'Explorar', icon: SlidersHorizontal },
    { id: 'retencion' as const, label: 'Retención', icon: ShieldAlert },
  ]
  const activity = useMemo(() => computeActivity(data?.dates ?? []), [data?.dates])
  const climate = useMemo(() => computeClimate(data?.sentiment ?? []), [data?.sentiment])
  const retention = useMemo(() => computeRetention(data?.statuses ?? []), [data?.statuses])
  const chartSkeletons = <>
    <ChartSkeleton title="Interacciones por dispositivo" hint="Distribución por dispositivo" order={6} reducedMotion={reducedMotion} />
    <ChartSkeleton title="Usuarios por país" hint="Los diez países con más usuarios" order={7} reducedMotion={reducedMotion} />
    <ChartSkeleton title="Interacciones por fecha" hint="Actividad diaria registrada" order={8} reducedMotion={reducedMotion} />
    <ChartSkeleton title="Distribución de sentimiento" hint="Interacciones por categoría" order={9} reducedMotion={reducedMotion} />
    <ChartSkeleton title="Interacciones por tema (top 10)" hint="Temas con más interacciones" order={10} reducedMotion={reducedMotion} />
    <ChartSkeleton title="Usuarios por rango de edad" hint="Distribución de usuarios registrados" order={11} reducedMotion={reducedMotion} />
  </>
  return <>
    <a href="#dashboard-main" className="skip-link">Saltar al contenido principal</a>
    <main id="dashboard-main" tabIndex={-1} className="dashboard-shell min-h-screen">
    <header className="dashboard-header sticky top-0 z-10 border-b border-slate-800/90 bg-[#080d18]/90 backdrop-blur-xl">
      <div className="dashboard-header-inner mx-auto flex max-w-[1440px] items-center justify-between px-4 py-4 sm:px-7 lg:px-10">
        <div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-blue-700 text-white"><Activity size={19} /></div><div><h1 className="text-sm font-bold tracking-[0.12em] text-white">COMMUNITY 360</h1><p className="mt-0.5 hidden text-xs text-slate-500 sm:block">Panel de comunidad</p></div></div>
        <div className="flex items-center gap-3"><Badge tone={connected ? 'blue' : 'slate'}>{connected ? <><Wifi size={13} className="mr-1.5" />En vivo</> : <><WifiOff size={13} className="mr-1.5" />Reconectando</>}</Badge><Button variant="ghost" ariaLabel="Cerrar sesión" onClick={onLogout}><LogOut size={15} /><span className="hidden sm:inline">Cerrar sesión</span></Button></div>
      </div>
    </header>
    <div className="dashboard-layout">
    <aside className="dashboard-sidebar" aria-label="Navegación principal">
      <p className="sidebar-label">Panel</p>
      <nav className="section-nav">
        {sections.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => { if (id === 'graficas') setChartRequested(true); if (id === 'explorar') setExploreSentiment(''); setActiveSection(id) }} aria-current={activeSection === id ? 'page' : undefined} className={`section-nav-item ${activeSection === id ? 'section-nav-active' : ''}`}><Icon size={18} strokeWidth={1.8} /><span>{label}</span></button>)}
      </nav>
      <div className="sidebar-status"><span className={`live-indicator h-2 w-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-slate-600'}`} /><span>{connected ? 'Conexión activa' : 'Reconectando'}</span></div>
    </aside>
    <div className="dashboard-content px-4 py-7 sm:px-7 sm:py-9 lg:px-10">
      <section key={activeSection} className="section-panel" aria-label={sections.find(section => section.id === activeSection)?.label}>
      {activeSection === 'resumen' && <div className="dashboard-intro mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="section-eyebrow text-sm text-blue-300">COMMUNITY 360 <span aria-hidden="true">/</span> RESUMEN</p><h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">La actividad de tu comunidad</h2><p className="mt-2 text-sm text-slate-400">Prioriza la revisión de usuarios y temas. Cada señal indica el alcance de sus datos.</p></div><Button variant="ghost" onClick={() => setReload(value => value + 1)}>Actualizar datos</Button></div>}
      {(waking || (!data && !error)) && <p role="status" className="mb-5 text-sm text-slate-400">{waking ? 'Reconectando con el servidor…' : 'Cargando indicadores…'}</p>}
      {error && <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200"><span>{error}</span><button onClick={() => setReload(value => value + 1)} className="cursor-pointer font-semibold text-white underline underline-offset-4">Reintentar</button></div>}
      {activeSection === 'resumen' && <>
      <div className="signal-grid grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card style={{ '--stagger-index': 0 } as CSSProperties} className="reveal-card p-5">
          <div className="flex items-start justify-between"><div><p className="text-sm font-medium text-slate-200">Actividad</p><p className="mt-0.5 text-xs text-slate-500">30 días hasta el último registro</p></div><span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-500/10 text-blue-300"><Activity size={18} /></span></div>
          <p className="mt-4 font-code text-3xl font-medium tracking-tight text-white">{data ? format.format(activity.current) : '—'}</p>
          <p className="mt-1 text-xs text-slate-500">interacciones en el periodo</p><p className="mt-2 text-xs text-slate-400">{activity.period ?? 'Sin fechas registradas'}</p><p className="mt-2 text-xs text-slate-400">{kpis?.participantes_30d === undefined ? 'Participantes del periodo no disponibles' : `${format.format(kpis.participantes_30d)} personas con al menos una interacción`}</p>
          <div className="mt-3 text-xs">{!data ? <span className="text-slate-400">{error ? 'Sin datos disponibles' : 'Cargando…'}</span> : activity.delta === null ? <span className="text-slate-500">Sin actividad anterior para calcular variación</span> : <span className={`inline-flex items-center gap-1 font-medium ${activity.delta >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{activity.delta >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}{activity.delta >= 0 ? '+' : ''}{activity.delta.toFixed(1)}% vs. 30 días previos</span>}</div>
        </Card>
        <Card style={{ '--stagger-index': 1 } as CSSProperties} className="reveal-card p-5">
          <div className="flex items-start justify-between"><div><p className="text-sm font-medium text-slate-200">Retención</p><p className="mt-0.5 text-xs text-slate-500">Estado registrado en la fuente</p></div><span className="grid h-9 w-9 place-items-center rounded-lg bg-amber-500/10 text-amber-300"><ShieldAlert size={18} /></span></div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div><p className="font-code text-xl font-semibold text-emerald-300">{data ? format.format(retention.activo) : '—'}</p><p className="mt-1 text-[11px] text-slate-500">Activos</p></div>
            <div className="rounded-lg bg-amber-500/10 py-1"><p className="font-code text-xl font-semibold text-amber-200">{data ? format.format(retention.enRiesgo) : '—'}</p><p className="mt-1 text-[11px] text-amber-300/80">En riesgo</p></div>
            <div><p className="font-code text-xl font-semibold text-rose-300">{data ? format.format(retention.inactivo) : '—'}</p><p className="mt-1 text-[11px] text-slate-500">Inactivos</p></div>
          </div>
          <button type="button" onClick={() => setActiveSection('retencion')} className="signal-link mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200">Ver usuarios en riesgo <ArrowRight size={14} /></button>
        </Card>
        <Card style={{ '--stagger-index': 2 } as CSSProperties} className="reveal-card p-5">
          <div className="flex items-start justify-between"><div><p className="text-sm font-medium text-slate-200">Clima</p><p className="mt-0.5 text-xs text-slate-500">Señales para revisar · todo el historial</p></div><span className="grid h-9 w-9 place-items-center rounded-lg bg-rose-500/10 text-rose-300"><AlertTriangle size={18} /></span></div>
          <p className="mt-4 font-code text-3xl font-medium tracking-tight text-white">{data && climate.total > 0 ? `${climate.pctNeg.toFixed(1)}%` : '—'}</p>
          <p className="mt-1 text-xs text-slate-500">interacciones negativas entre las valoradas</p><p className="mt-2 text-xs text-slate-400">{climate.total > 0 ? `${format.format(climate.negativo)} de ${format.format(climate.total)} interacciones valoradas. Revisar el contenido antes de moderar.` : 'Sin interacciones valoradas para evaluar.'}</p><p className="mt-1 text-xs text-slate-400">Sin valoración: {data ? format.format(climate.sinValoracion) : '—'}</p>
          {data && climate.total > 0 && <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-slate-800" role="img" aria-label={`Positivas ${climate.positivo}, neutrales ${climate.neutral}, negativas ${climate.negativo}`}><span className="bg-emerald-500" style={{ width: `${(climate.positivo / climate.total) * 100}%` }} /><span className="bg-slate-500" style={{ width: `${(climate.neutral / climate.total) * 100}%` }} /><span className="bg-rose-500" style={{ width: `${(climate.negativo / climate.total) * 100}%` }} /></div>}
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500"><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />Positivas {data ? format.format(climate.positivo) : '—'}</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-500" />Neutrales {data ? format.format(climate.neutral) : '—'}</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" />Negativas {data ? format.format(climate.negativo) : '—'}</span></div>
          <button type="button" onClick={() => { setExploreSentiment('negativo'); setActiveSection('explorar') }} className="signal-link mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 hover:text-blue-200">Revisar temas negativos <ArrowRight size={14} /></button>
        </Card>
      </div>
      <div className="metric-grid mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {!data && !error ? <>
          <Metric played={metricRef("Usuarios")} title="Usuarios" value={null} detail="" icon={<Users size={18} />} loading order={4} />
          <Metric played={metricRef("Interacciones")} title="Interacciones" value={null} detail="" icon={<MessageSquareText size={18} />} loading order={5} />
          <Metric played={metricRef("Consentimiento")} title="Permiso de datos" value={null} detail="" icon={<LockKeyhole size={18} />} accent="amber" loading order={6} />
        </> : <>
          <Metric played={metricRef("Usuarios")} title="Usuarios" value={kpis?.total_usuarios ?? null} detail="Usuarios registrados" icon={<Users size={18} />} order={4} reducedMotion={reducedMotion} />
          <Metric played={metricRef("Interacciones")} title="Interacciones" value={kpis?.total_interacciones ?? null} detail="Total acumulado" icon={<MessageSquareText size={18} />} order={5} reducedMotion={reducedMotion} />
          <Metric played={metricRef("Consentimiento")} title="Permiso de datos" value={kpis?.porcentaje_consentimiento ?? null} detail={kpis ? `${format.format(kpis.usuarios_con_consentimiento)} de ${format.format(kpis.total_usuarios)} autorizaron su ubicación` : 'Usuarios que autorizaron su ubicación'} icon={<LockKeyhole size={18} />} accent="amber" order={6} reducedMotion={reducedMotion} />
        </>}
      </div>
      </>}
      {(activeSection === 'graficas' || activeSection === 'tiempo-real') && <div className="chart-grid mt-7 grid gap-4 lg:grid-cols-2">
        {activeSection === 'graficas' && chartError && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200 lg:col-span-2"><span>{chartError}</span><button onClick={() => setChartReload(value => value + 1)} className="font-semibold text-white underline underline-offset-4">Reintentar gráficas</button></div>}
        {activeSection === 'graficas' && (data && charts
          ? <Suspense fallback={chartSkeletons}><ChartsPanel data={{ ...data, ...charts }} reducedMotion={reducedMotion} /></Suspense>
          : !error && !chartError && chartSkeletons)}
        {activeSection === 'tiempo-real' && <Card className="chart-card live-feed-card p-5 sm:p-6 lg:col-span-2"><div className="mb-5 flex items-start justify-between"><div><h2 className="text-sm font-semibold text-slate-100">Indicadores en vivo</h2><p className="mt-1 text-xs text-slate-500">Totales acumulados actualizados en vivo. Los análisis históricos se actualizan desde Resumen.</p></div><Badge tone={connected ? 'blue' : 'amber'}>{connected ? 'Conectado' : 'Reconectando'}</Badge></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><div className="rounded-lg border border-slate-800/80 bg-[#09111e] px-4 py-3"><p className="text-xs text-slate-500">Usuarios</p><p className="mt-1 font-code text-2xl text-white">{kpis ? format.format(kpis.total_usuarios) : '—'}</p></div><div className="rounded-lg border border-slate-800/80 bg-[#09111e] px-4 py-3"><p className="text-xs text-slate-500">Interacciones</p><p className="mt-1 font-code text-2xl text-white">{kpis ? format.format(kpis.total_interacciones) : '—'}</p></div><div className="rounded-lg border border-slate-800/80 bg-[#09111e] px-4 py-3"><p className="text-xs text-slate-500">Permiso de datos</p><p className="mt-1 font-code text-2xl text-white">{kpis ? `${kpis.porcentaje_consentimiento}%` : '—'}</p></div><div className="rounded-lg border border-slate-800/80 bg-[#09111e] px-4 py-3"><p className="text-xs text-slate-500">Ánimo general</p><p className="mt-1 font-code text-2xl text-white">{kpis && kpis.sentimiento_promedio !== null ? (kpis.sentimiento_promedio > 0.15 ? 'Positivo' : kpis.sentimiento_promedio < -0.15 ? 'Negativo' : 'Neutral') : '—'}</p></div></div><p className="mt-4 flex items-center gap-2 text-xs text-slate-500"><span className={`live-indicator h-2 w-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-slate-600'}`} />Última actualización: {lastUpdate ? lastUpdate.toLocaleTimeString('es-MX') : '—'}</p></Card>}
      </div>}
      {activeSection === 'interacciones' && <InteractionsSection token={token} format={format} onChanged={() => setReload(value => value + 1)} />}
      {activeSection === 'explorar' && <Suspense fallback={<div className="grid min-h-[320px] place-items-center text-sm text-slate-500">Cargando…</div>}><ExploreSection initialSentiment={exploreSentiment} token={token} reducedMotion={reducedMotion} /></Suspense>}
      {activeSection === 'retencion' && <RetentionSection token={token} statuses={data?.statuses ?? null} format={format} />}
      <footer className="mt-8 flex items-center justify-between border-t border-slate-800/70 pt-4 text-xs text-slate-600"><span>COMMUNITY 360</span><span>Panel de gestión de comunidad</span></footer>
      </section>
    </div>
    </div>
    </main>
  </>
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const logout = useCallback(() => { localStorage.removeItem(TOKEN_KEY); setToken(null) }, [])
  return token ? <Dashboard token={token} onLogout={logout} /> : <Login onLogin={setToken} />
}
