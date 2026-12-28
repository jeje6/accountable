import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from 'recharts'
import { OPEN_STAGES, type MonthPoint, type StageValue } from '../../lib/api'
import { STAGE_LABELS, count, money, moneyShort, moneyWhole, month } from '../../lib/format'

/** Largeur mesurée : un graphique n'est dessiné qu'une fois sa place connue. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return { ref, width }
}

interface FrameProps {
  height: number
  /** Le même contenu en texte, pour les lecteurs d'écran. */
  text: { title: string; lines: string[] }
  children: (width: number) => ReactNode
}

function Frame({ height, text, children }: FrameProps) {
  const { ref, width } = useWidth()
  return (
    <>
      <div ref={ref} style={{ height }} aria-hidden>
        {width > 0 && children(width)}
      </div>
      <ul className="sr-only" aria-label={text.title}>
        {text.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </>
  )
}

const AXIS = { fill: 'var(--ink-muted)', fontSize: 11, fontFamily: 'var(--mono)' }
const COMMON = { axisLine: false, tickLine: false, tick: AXIS } as const

/** Un mois sur deux, trois ou quatre quand la place manque, toujours avec le dernier. */
function monthTicks(months: MonthPoint[], width: number) {
  const step = Math.ceil(66 / (width / months.length))
  return months.filter((_, i) => (months.length - 1 - i) % step === 0).map((m) => m.month)
}

/** Graduations rondes, de 0 jusqu'au-dessus du maximum. */
export function niceTicks(max: number, minimum: number) {
  const target = Math.max(max, minimum) / 5
  const power = 10 ** Math.floor(Math.log10(target))
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= target)!
  return Array.from({ length: Math.ceil(Math.max(max, minimum) / step) + 1 }, (_, i) => i * step)
}

interface TipProps {
  active?: boolean
  payload?: readonly { payload?: MonthPoint }[]
  text: (point: MonthPoint) => string
}

function Tip({ active, payload, text }: TipProps) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  return (
    <div className="chart-tip">
      {month(point.month)}
      <b className="num">{text(point)}</b>
    </div>
  )
}

export function RevenueChart({ months }: { months: MonthPoint[] }) {
  const ticks = niceTicks(Math.max(...months.map((m) => m.value)), 10_000)
  const last = months.length - 1
  return (
    <Frame
      height={336}
      text={{
        title: 'Revenu gagné par mois',
        lines: months.map((m) => `${month(m.month)}\u00a0: ${money(m.value)}`),
      }}
    >
      {(width) => (
        <AreaChart
          width={width}
          height={336}
          data={months}
          accessibilityLayer={false}
          margin={{ top: 26, right: 20, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--sea-green)" stopOpacity={0.26} />
              <stop offset="1" stopColor="var(--sea-green)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <YAxis
            {...COMMON}
            width={70}
            tickMargin={4}
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            tickFormatter={moneyShort}
          />
          <XAxis
            {...COMMON}
            dataKey="month"
            height={28}
            ticks={monthTicks(months, width - 90)}
            interval={0}
            tickFormatter={month}
            tickMargin={7}
            padding={{ left: (width - 90) / 24, right: (width - 90) / 24 }}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ stroke: 'var(--chart-cursor)' }}
            content={<Tip text={(m) => money(m.value)} />}
          />
          <Area
            dataKey="value"
            type="linear"
            stroke="var(--sea-green-text)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            fill="url(#revenue-fill)"
            fillOpacity={1}
            isAnimationActive={false}
            activeDot={{
              r: 5,
              fill: 'var(--sea-green-text)',
              stroke: 'var(--panel)',
              strokeWidth: 2,
            }}
            dot={({ cx, cy, index }) =>
              index === last ? (
                <g key="last">
                  <circle
                    cx={cx}
                    cy={cy}
                    r={6}
                    fill="var(--sea-green-text)"
                    stroke="var(--panel)"
                    strokeWidth={2.5}
                  />
                  <text
                    x={(cx ?? 0) + 16}
                    y={(cy ?? 0) - 13}
                    textAnchor="end"
                    className="chart-value"
                  >
                    {moneyWhole(months[last].value)}
                  </text>
                </g>
              ) : (
                <g key={index} />
              )
            }
          />
        </AreaChart>
      )}
    </Frame>
  )
}

export function WonDealsChart({ months }: { months: MonthPoint[] }) {
  const top = Math.max(2, ...months.map((m) => m.count))
  const step = Math.ceil(top / 6)
  const ticks = Array.from({ length: Math.ceil(top / step) + 1 }, (_, i) => i * step)
  const text = (m: MonthPoint) => count(m.count, 'affaire gagnée', 'affaires gagnées')
  return (
    <Frame
      height={306}
      text={{
        title: 'Affaires gagnées par mois',
        lines: months.map((m) => `${month(m.month)}\u00a0: ${text(m)}`),
      }}
    >
      {(width) => (
        <BarChart
          width={width}
          height={306}
          data={months}
          accessibilityLayer={false}
          barCategoryGap={3}
          margin={{ top: 26, right: 20, bottom: 0, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <YAxis {...COMMON} width={24} ticks={ticks} domain={[0, ticks[ticks.length - 1]]} />
          <XAxis
            {...COMMON}
            dataKey="month"
            height={28}
            ticks={monthTicks(months, width - 44)}
            interval={0}
            tickFormatter={month}
            tickMargin={7}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ fill: 'var(--tint)' }}
            content={<Tip text={text} />}
          />
          <Bar
            dataKey="count"
            fill="var(--sea-green)"
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
        </BarChart>
      )}
    </Frame>
  )
}

/** Un morceau de barre, avec sa valeur si la place suffit. */
function Segment({
  x,
  y,
  width,
  height,
  stage,
  value,
  last,
}: BarShapeProps & { stage: string; last: boolean }) {
  const amount = Number(Array.isArray(value) ? value[1] - value[0] : value)
  const inner = Math.max(Number(width) - (last ? 0 : 2), 0)
  if (!amount || !inner) return <g />
  return (
    <g data-stage={stage}>
      <title>{`${STAGE_LABELS[stage as StageValue['stage']]}\u00a0: ${money(amount)}`}</title>
      <rect x={x} y={y} width={inner} height={height} rx={4} fill="var(--stage)" />
      {inner > 78 && (
        <text
          x={Number(x) + 8}
          y={Number(y) + Number(height) / 2 + 4}
          fill="var(--on-stage)"
          className="segment-value"
        >
          {moneyShort(amount)}
        </text>
      )}
    </g>
  )
}

interface StageBarProps {
  label: string
  total: number
  /** Même échelle pour les deux barres : la valeur ouverte. */
  scale: number
  stages: StageValue[]
  field: 'value' | 'expected_revenue'
}

export function StageBar({ label, total, scale, stages, field }: StageBarProps) {
  const row = Object.fromEntries(stages.map((s) => [s.stage, s[field]]))
  // 2 px entre deux morceaux, mais rien après le dernier : la barre va jusqu'au bord.
  const last = OPEN_STAGES.findLast((stage) => row[stage] > 0)
  return (
    <div className="stage-bar">
      <p>
        {label}
        <b className="num">{moneyWhole(total)}</b>
      </p>
      <Frame
        height={28}
        text={{
          title: `${label} par étape`,
          lines: stages.map((s) => `${STAGE_LABELS[s.stage]}\u00a0: ${money(s[field])}`),
        }}
      >
        {(width) => (
          <BarChart
            width={width}
            height={28}
            data={[row]}
            layout="vertical"
            accessibilityLayer={false}
            barCategoryGap={0}
            margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
          >
            <XAxis type="number" hide domain={[0, Math.max(scale, 1)]} />
            <YAxis type="category" hide />
            {OPEN_STAGES.map((stage) => (
              <Bar
                key={stage}
                dataKey={stage}
                stackId="all"
                isAnimationActive={false}
                shape={(props: BarShapeProps) => (
                  <Segment {...props} stage={stage} last={stage === last} />
                )}
              />
            ))}
          </BarChart>
        )}
      </Frame>
    </div>
  )
}
