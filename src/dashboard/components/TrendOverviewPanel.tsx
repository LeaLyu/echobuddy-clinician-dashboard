import { useId } from 'react'

type TrendPoint = { label: string; value: number } // value 0..1

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

function buildPolyline(points: Array<{ x: number; y: number }>) {
  return points.map((p) => `${p.x},${p.y}`).join(' ')
}

function LineChart(props: { points: TrendPoint[]; yLabel?: string; valueFormatter?: (v: number) => string }) {
  const { points, valueFormatter, yLabel } = props
  const w = 560
  const h = 160
  const pad = 18
  const gid = useId().replace(/:/g, '')

  const minV = 0
  const maxV = 1

  const xy = points.map((p, idx) => {
    const x = pad + (idx * (w - pad * 2)) / Math.max(1, points.length - 1)
    const yNorm = (p.value - minV) / (maxV - minV)
    const y = pad + (1 - yNorm) * (h - pad * 2)
    return { x, y }
  })

  const poly = buildPolyline(xy)
  const last = xy[xy.length - 1]
  const baseY = h - pad
  const areaPoly = `${xy.map((p) => `${p.x},${p.y}`).join(' ')} ${last?.x ?? pad},${baseY} ${xy[0]?.x ?? pad},${baseY}`

  return (
    <div className="cd-trendChartWrap">
      <svg className="cd-trendChart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={yLabel ?? 'Trend'}>
        <defs>
          <linearGradient id="cdLineGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(192,132,252,0.95)" />
            <stop offset="100%" stopColor="rgba(45,212,191,0.65)" />
          </linearGradient>
          <linearGradient id={`cdAreaGrad-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(192,132,252,0.28)" />
            <stop offset="80%" stopColor="rgba(45,212,191,0.12)" />
            <stop offset="100%" stopColor="rgba(45,212,191,0)" />
          </linearGradient>
        </defs>
        <g opacity={0.8}>
          <line x1={pad} y1={pad} x2={w - pad} y2={pad} stroke="rgba(255,255,255,0.08)" />
          <line x1={pad} y1={pad + (h - pad * 2) / 2} x2={w - pad} y2={pad + (h - pad * 2) / 2} stroke="rgba(255,255,255,0.05)" />
          <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="rgba(255,255,255,0.08)" />
        </g>

        {points.length >= 2 ? (
          <>
            <polygon points={areaPoly} fill={`url(#cdAreaGrad-${gid})`} opacity={1} />
            <polyline points={poly} fill="none" stroke="url(#cdLineGrad)" strokeWidth={3.4} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={last?.x ?? pad} cy={last?.y ?? pad} r={5.2} fill="rgba(192,132,252,1)" stroke="rgba(0,0,0,0.35)" strokeWidth={1} />
          </>
        ) : null}
      </svg>

      <div className="cd-trendLegend">
        {points.length ? (
          <>
            <span className="cd-trendLegendItem">
              Latest: <span className="cd-mono">{valueFormatter ? valueFormatter(points[points.length - 1]!.value) : `${Math.round(points[points.length - 1]!.value * 100)}%`}</span>
            </span>
          </>
        ) : (
          <span className="cd-muted">No data in range.</span>
        )}
      </div>
    </div>
  )
}

export default function TrendOverviewPanel(props: {
  overallTrend: Array<{ label: string; accuracy: number }>
  phonemeLabel?: string
  phonemeSeries: Array<{ label: string; accuracy: number | null }>
  practiceBars: Array<{ dateISO: string; practiced: boolean }>
}) {
  const { overallTrend, phonemeLabel, phonemeSeries, practiceBars } = props

  const overallPoints: TrendPoint[] = overallTrend.map((p) => ({ label: p.label, value: clamp(p.accuracy, 0, 1) }))
  const phonemePoints = phonemeSeries
    .filter((p) => p.accuracy !== null)
    .map((p) => ({ label: p.label, value: clamp((p.accuracy ?? 0), 0, 1) }))

  return (
    <div className="cd-trendGrid">
      <div className="cd-trendCard">
        <div className="cd-trendCardHeader">Accuracy Trend</div>
        <LineChart points={overallPoints} yLabel="Overall accuracy trend" valueFormatter={(v) => `${Math.round(v * 100)}%`} />
      </div>

      <div className="cd-trendCard cd-practiceCard">
        <div className="cd-trendCardHeader">Practice Adherence (14d)</div>
        <div className="cd-practiceBars" role="img" aria-label="Practice adherence in last 14 days">
          {practiceBars.map((b) => (
            <div key={b.dateISO} className={`cd-practiceBar ${b.practiced ? 'isOn' : 'isOff'}`} title={b.practiced ? `Practiced: ${b.dateISO}` : `No practice: ${b.dateISO}`} />
          ))}
        </div>
        <div className="cd-trendLegend cd-practiceLegend">
          <span className="cd-trendLegendItem">
            Days practiced: <span className="cd-mono">{practiceBars.filter((b) => b.practiced).length}</span>
          </span>
        </div>
      </div>

      <div className="cd-trendCard cd-trendCardSpan">
        <div className="cd-trendCardHeader">
          Phoneme Trend {phonemeLabel ? <span className="cd-strong">({phonemeLabel})</span> : null}
        </div>
        {phonemeSeries.length ? (
          <LineChart points={phonemePoints} yLabel="Phoneme trend" valueFormatter={(v) => `${Math.round(v * 100)}%`} />
        ) : (
          <div className="cd-emptyState">Select a phoneme to view its recent trend.</div>
        )}
      </div>
    </div>
  )
}

