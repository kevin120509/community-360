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
          <CartesianGrid stroke="#243029" vertical={false} />
          <XAxis dataKey="fecha" tickFormatter={formatChartDate} interval="preserveStartEnd" tick={{ fill: '#9EADA4', fontSize: 9 }} axisLine={false} tickLine={false} tickMargin={8} minTickGap={8} />
          <YAxis allowDecimals={false} tick={{ fill: '#75867D', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ stroke: '#6DDBA5', strokeWidth: 1 }} labelFormatter={formatChartDate} contentStyle={{ background: '#19251E', border: '1px solid #3E6650', borderRadius: 8, color: '#ffffff' }} labelStyle={{ color: '#ffffff', fontWeight: 600 }} itemStyle={{ color: '#ffffff' }} />
          <Line type="linear" dataKey="total" name="Interacciones" isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" stroke="#6DDBA5" strokeWidth={2.4} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div> : <EmptyChart loaded />}
  </Card>
}
