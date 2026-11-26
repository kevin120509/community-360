// En desarrollo apunta al backend local; en producción (Vercel) se definen
// VITE_API_URL y VITE_WS_URL con la dirección pública del backend desplegado.
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}
export const API_URL = env.VITE_API_URL ?? 'http://localhost:8000'
export const WS_URL = env.VITE_WS_URL ?? 'ws://localhost:8000'

export type Kpis = {
  total_usuarios: number
  total_interacciones: number
  total_dispositivos: number
  usuarios_con_consentimiento: number
  porcentaje_consentimiento: number
  sentimiento_promedio: number
}

export type SentimientoRow = { categoria: 'positivo' | 'neutral' | 'negativo'; total: number }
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
  pais: string
}
export type ExploreGroupBy = 'tema' | 'canal' | 'tipo' | 'idioma' | 'dispositivo' | 'sentimiento'
export type ExploreRow = { categoria: string; total: number }

export type Interaction = {
  id_interaccion: number
  id_usuario: string | number
  fecha_hora: string
  canal: string
  tipo: string
  tema: string
  sentimiento: number
  idioma: string
  dispositivo: string | null
  reacciones_recibidas: number
}

export type LiveEvent = {
  usuario: string
  dispositivo: string
  canal: string
  tema: string
  sentimiento: number
}

export async function apiFetch<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    },
  })
  if (response.status === 401) {
    window.dispatchEvent(new Event('auth:expired'))
    throw new Error('La sesión expiró. Inicia sesión de nuevo.')
  }
  if (!response.ok) throw new Error('No se pudo cargar la información. Inténtalo de nuevo.')
  return response.json() as Promise<T>
}
