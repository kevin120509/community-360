// Sección "Eventos": muestra datos REALES de los usuarios que no aparecen en
// ninguna otra sección — interés principal, plataforma principal y asistencia a
// eventos. Importa recharts, por eso se carga en diferido (React.lazy).
import { type CSSProperties, useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { apiFetch, type EventosPayload } from '../lib/api'
import { Card, ChartHeading, EmptyChart } from '../shared'

const PLATFORM_COLORS = ['#6DDBA5', '#3E6650', '#A78BFA', '#60A5FA', '#F4B860', '#E78080', '#75867D']

const asistenciaLabel: Record<string, string> = {
  ninguno: 'Ningún evento',
  pocos: '1 a 2 eventos',
  varios: '3 a 5 eventos',
  muchos: '6 o más eventos',
}

export default function EventsSection({ token, reducedMotion }: { token: string; reducedMotion: boolean }) {
  const [data, setData] = useState<EventosPayload | null>(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const init = { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]) }
    setError('')
    apiFetch<EventosPayload>('/dashboard/eventos', token, init)
      .then(payload => { if (!controller.signal.aborted) setData(payload) })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los eventos.') })
    return () => controller.abort()
  }, [token, reload])

  const asistencia = data?.asistencia
  const tramos = asistencia
    ? (['ninguno', 'pocos', 'varios', 'muchos'] as const).map(clave => ({ clave, label: asistenciaLabel[clave], total: asistencia[clave] ?? 0 }))
    : []
  const maxTramo = Math.max(1, ...tramos.map(t => t.total))

  return <div className="mt-7">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="section-eyebrow text-sm text-emerald-300">COMMUNITY 360 <span aria-hidden="true">/</span> EVENTOS</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Intereses, plataformas y asistencia</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">Perfil real de los miembros: por qué temas se interesan, en qué plataforma participan y cuántos eventos han asistido. Datos de la base, sin repetir otras secciones.</p>
      </div>
      <button type="button" onClick={() => setReload(v => v + 1)} className="text-xs font-semibold text-emerald-300 hover:text-emerald-200">Actualizar</button>
    </div>

    {error && <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200"><span>{error}</span><button onClick={() => setReload(v => v + 1)} className="font-semibold text-white underline underline-offset-4">Reintentar</button></div>}

    <div className="chart-grid grid gap-4 lg:grid-cols-2">
      <Card style={{ '--stagger-index': 0 } as CSSProperties} className="chart-card reveal-card p-5 sm:p-6">
        <ChartHeading title="Usuarios por interés principal" hint="A qué tema está más orientado cada miembro" />
        {data && data.por_interes.length ? <div style={{ height: Math.max(288, data.por_interes.length * 40) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.por_interes} layout="vertical" barCategoryGap="22%" margin={{ top: 0, right: 34, left: 0, bottom: 0 }}>
              <defs><linearGradient id="interesBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6DDBA5" /><stop offset="100%" stopColor="#2B4D3A" /></linearGradient></defs>
              <CartesianGrid stroke="#243029" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fill: '#75867D', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="interes" interval={0} width={150} tick={{ fill: '#9EADA4', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: 'rgba(109, 219, 165,0.45)' }} contentStyle={{ background: '#19251E', border: '1px solid #3E6650', borderRadius: 8, color: '#ffffff' }} labelStyle={{ color: '#ffffff', fontWeight: 600 }} itemStyle={{ color: '#ffffff' }} />
              <Bar dataKey="total" name="Usuarios" fill="url(#interesBar)" isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" radius={[0, 6, 6, 0]}><LabelList dataKey="total" position="right" fill="#CFF3E0" fontSize={11} /></Bar>
            </BarChart>
          </ResponsiveContainer>
        </div> : <EmptyChart loaded={!!data} />}
      </Card>

      <Card style={{ '--stagger-index': 1 } as CSSProperties} className="chart-card reveal-card p-5 sm:p-6">
        <ChartHeading title="Plataforma principal" hint="De la más usada (arriba) a la menos usada (abajo)" />
        {data && data.por_plataforma.length ? <div style={{ height: Math.max(288, data.por_plataforma.length * 44) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.por_plataforma} layout="vertical" barCategoryGap="22%" margin={{ top: 0, right: 34, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#243029" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fill: '#75867D', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="plataforma" interval={0} width={110} tick={{ fill: '#9EADA4', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: 'rgba(109, 219, 165,0.45)' }} contentStyle={{ background: '#19251E', border: '1px solid #3E6650', borderRadius: 8, color: '#ffffff' }} labelStyle={{ color: '#ffffff', fontWeight: 600 }} itemStyle={{ color: '#ffffff' }} />
              <Bar dataKey="total" name="Usuarios" isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" radius={[0, 6, 6, 0]}>
                {data.por_plataforma.map((_, i) => <Cell key={i} fill={PLATFORM_COLORS[i % PLATFORM_COLORS.length]} />)}
                <LabelList dataKey="total" position="right" fill="#CFF3E0" fontSize={11} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div> : <EmptyChart loaded={!!data} />}
      </Card>

      <Card style={{ '--stagger-index': 2 } as CSSProperties} className="reveal-card p-5 sm:p-6 lg:col-span-2">
        <ChartHeading title="Asistencia a eventos" hint="Cuántos eventos han asistido los miembros (dato real de cada usuario)" />
        {asistencia ? <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tramos.map(({ clave, label, total }) => <div key={clave} className="rounded-xl border border-slate-800/80 bg-[#19251E] p-4">
              <p className="font-code text-2xl font-semibold text-white">{total.toLocaleString('es-MX')}</p>
              <p className="mt-1 text-xs text-slate-400">{label}</p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-800"><span className="block h-full rounded-full bg-emerald-500" style={{ width: `${(total / maxTramo) * 100}%` }} /></div>
            </div>)}
          </div>
          <p className="mt-4 text-sm text-slate-400">En total se registran <span className="font-semibold text-emerald-300">{asistencia.total_asistencias.toLocaleString('es-MX')}</span> asistencias a eventos, con un promedio de <span className="font-semibold text-emerald-300">{asistencia.promedio ?? 0}</span> por usuario.</p>
        </> : <EmptyChart loaded={!!data} />}
      </Card>
    </div>
  </div>
}
