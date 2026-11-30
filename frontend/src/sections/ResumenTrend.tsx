// Gráfica de línea del Resumen: interacciones por día. Usa los datos que el
// Resumen ya trae (/dashboard/interacciones-por-fecha), sin pedir nada nuevo.
// Importa recharts, por eso se carga en diferido (React.lazy) y no entra en el
// bundle del login.
import { type CSSProperties } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, ChartHeading, EmptyChart, formatChartDate } from '../shared'

export default function ResumenTrend({ dates, reducedMotion }: { dates: { fecha: string; total: number }[]; reducedMotion: boolean }) {
  return <Card style={{ '--stagger-index': 3 } as CSSProperties} className="chart-card reveal-card mt-4 p-5 sm:p-6">
    <ChartHeading title="Interacciones por día" hint="Últimos 30 días registrados; cero indica días sin interacciones" />
    {dates.length ? <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={dates} margin={{ top: 8, right: 2, left: -22, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="fecha" tickFormatter={formatChartDate} interval="preserveStartEnd" tick={{ fill: 'var(--text-2)', fontSize: 9 }} axisLine={false} tickLine={false} tickMargin={8} minTickGap={8} />
          <YAxis allowDecimals={false} tick={{ fill: 'var(--text-3)', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ stroke: 'var(--accent)', strokeWidth: 1 }} labelFormatter={formatChartDate} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border-active)', borderRadius: 8, color: 'var(--text)' }} labelStyle={{ color: 'var(--text)', fontWeight: 600 }} itemStyle={{ color: 'var(--text)' }} />
          <Line type="linear" dataKey="total" name="Interacciones" isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" stroke="var(--accent)" strokeWidth={2.4} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div> : <EmptyChart loaded />}
  </Card>
}
