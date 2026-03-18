export default function KpiCard(props: {
  label: string
  value: string
  hint?: string
  tone?: 'good' | 'warn' | 'bad' | 'neutral'
}) {
  const { label, value, hint, tone = 'neutral' } = props

  return (
    <div className={`cd-kpi ${tone ? `tone-${tone}` : ''}`}>
      <div className="cd-kpiLabel">{label}</div>
      <div className="cd-kpiValue">{value}</div>
      {hint && <div className="cd-kpiHint">{hint}</div>}
    </div>
  )
}

