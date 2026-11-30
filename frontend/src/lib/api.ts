// En desarrollo apunta al backend local; en producción VITE_API_URL define
// la dirección pública del backend desplegado.
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}
// Vite reenvía /api a Render en desarrollo; las URLs explícitas conservan prioridad.
export const API_URL = env.VITE_API_URL?.trim() || (env.DEV ? '/api' : 'http://localhost:8000')

// Solo respuestas agregadas o la primera página de Retención. La caché vive en
// memoria, se separa por sesión y caduca pronto; filtros y detalles siguen en vivo.
const DEFAULT_PATHS = new Set([
  '/dashboard/v2/participacion?',
  '/dashboard/v2/conversaciones?',
  '/dashboard/v2/eventos?',
  '/dashboard/calidad',
  '/dashboard/eventos',
  '/dashboard/explorar?agrupar_por=canal',
  '/datos/usuarios?estatus=en_riesgo&orden=fecha_ingreso&limit=25&offset=0',
])
const CACHE_MS = 60_000
const cached = new Map<string, { value?: unknown; until: number; pending?: Promise<unknown> }>()
let cacheOwner: string | null = null
let cacheGeneration = 0

function useSessionCache(token: string) {
  if (cacheOwner !== token) { cached.clear(); cacheOwner = token; cacheGeneration++ }
}

export function clearPrefetchedData() { cached.clear(); cacheGeneration++ }

export function getPrefetchedData<T>(path: string, token: string): T | null {
  if (cacheOwner !== token) return null
  const entry = cached.get(path)
  return entry && entry.until > Date.now() && entry.value !== undefined ? entry.value as T : null
}

export function prefetchData(path: string, token: string): Promise<unknown> {
  return apiFetch(path, token)
}

export type Kpis = {
  participantes_30d?: number
  total_usuarios: number
  total_interacciones: number
  total_dispositivos: number
  usuarios_con_consentimiento: number
  porcentaje_consentimiento: number
  sentimiento_promedio: number | null
}

export type SentimientoRow = { categoria: 'positivo' | 'neutral' | 'negativo' | 'sin_valoracion'; total: number }
export type TemaRow = { tema: string; total: number }
export type EdadRow = { rango_edad: string; total: number }
export type EstatusRow = { estatus: string; total: number }

export type UsuarioRow = {
  id_usuario: string
  alias: string
  rango_edad: string
  interes_principal: string
  plataforma_principal: string
  es_artista: boolean
  estatus: string
  consentimiento_datos: boolean
  ultima_actividad: string | null
  fecha_ingreso: string | null
  pais: string
}
export type ExploreGroupBy = 'tema' | 'canal' | 'tipo' | 'idioma' | 'dispositivo' | 'sentimiento'
export type ExploreRow = { categoria: string; total: number }

// Vista "Eventos": atributos de los usuarios (interes, plataforma, asistencia).
export type EventosPayload = {
  por_interes: { interes: string; total: number }[]
  por_plataforma: { plataforma: string; total: number }[]
  asistencia: {
    ninguno: number
    pocos: number
    varios: number
    muchos: number
    total_asistencias: number
    promedio: number | null
  }
}

// Vista "Calidad de datos": cobertura de la carga ETL (última corrida).
export type CalidadPayload = {
  totales: {
    recibidos: number
    aceptados: number
    rechazados: number
    porcentaje_aceptacion: number
  }
  limpieza: {
    duplicados_eliminados: number
    nulos_normalizados: number
    sin_ubicacion_por_consentimiento: number
  }
  rechazos_por_motivo: { motivo: string; total: number }[]
}

export type Interaction = {
  id_interaccion: string
  id_usuario: string | number
  alias_usuario?: string
  fecha_hora: string
  canal: string
  tipo: string
  tema: string
  sentimiento: number | null
  idioma: string
  dispositivo: string | null
  reacciones_recibidas: number
}

export type LiveEvent = {
  usuario: string
  dispositivo: string
  canal: string
  tema: string
  sentimiento: number | null
}

function unavailableError() {
  return Object.assign(new Error('No se pudo conectar con el servidor. Inténtalo de nuevo.'), { code: 'NETWORK' })
}

export async function apiFetch<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  useSessionCache(token)
  const cacheable = DEFAULT_PATHS.has(path) && init?.cache !== 'no-store'
  if (cacheable) {
    const entry = cached.get(path)
    if (entry?.until && entry.until > Date.now() && entry.value !== undefined) return entry.value as T
    if (entry?.pending) return entry.pending as Promise<T>
  }
  const generation = cacheGeneration
  const request = fetchJson<T>(path, token, init)
  if (!cacheable) return request
  // Una petición con AbortSignal pertenece a una vista montada: no se comparte
  // hasta terminar, para que al salir de ella no cancele el precargado global.
  if (init?.signal) {
    return request.then(value => { if (cacheOwner === token && generation === cacheGeneration) cached.set(path, { value, until: Date.now() + CACHE_MS }); return value })
  }
  const pending = request.then(value => {
    if (cacheOwner === token && generation === cacheGeneration) cached.set(path, { value, until: Date.now() + CACHE_MS })
    return value
  }, reason => {
    if (cached.get(path)?.pending === pending) cached.delete(path)
    throw reason
  })
  cached.set(path, { until: 0, pending })
  return pending
}

async function fetchJson<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        ...(init?.headers ?? {}),
        Authorization: `Bearer ${token}`,
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      },
    })
  } catch {
    throw unavailableError()
  }
  if ([502, 503, 504].includes(response.status)) throw unavailableError()
  if (response.status === 401) {
    window.dispatchEvent(new Event('auth:expired'))
    throw new Error('La sesión expiró. Inicia sesión de nuevo.')
  }
  if (!response.ok) throw new Error('No se pudo cargar la información. Inténtalo de nuevo.')
  return response.json() as Promise<T>
}

// Escritura (crear / editar / borrar). A diferencia de apiFetch, intenta leer el
// campo `detail` que manda el backend para mostrar el motivo real del error
// (p. ej. "id_usuario no existe en el padrón") en vez de un mensaje genérico.
export async function apiSend<T>(path: string, token: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (response.status === 401) {
    window.dispatchEvent(new Event('auth:expired'))
    throw new Error('La sesión expiró. Inicia sesión de nuevo.')
  }
  if (!response.ok) {
    let detail = ''
    try {
      const data = await response.json() as { detail?: unknown }
      if (typeof data.detail === 'string') detail = data.detail
    } catch { /* respuesta sin cuerpo JSON */ }
    throw new Error(detail || 'No se pudo completar la operación. Inténtalo de nuevo.')
  }
  clearPrefetchedData()
  return response.json() as Promise<T>
}
