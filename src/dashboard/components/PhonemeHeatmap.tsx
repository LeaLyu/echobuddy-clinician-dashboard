import type { Phoneme, Session } from '../types'

function accuracyFromDrill(drill: { attempts: number; correct: number }) {
  if (!drill.attempts || drill.attempts <= 0) return null
  return drill.correct / drill.attempts
}

function accuracyToTone(accuracy: number | null, attempts: number) {
  if (attempts <= 0 || accuracy === null) return 'none'
  if (accuracy >= 0.85) return 'good'
  if (accuracy >= 0.7) return 'mid'
  if (accuracy >= 0.55) return 'warn'
  return 'bad'
}

export default function PhonemeHeatmap(props: {
  phonemes: Phoneme[]
  columns: Session[]
  selectedPhonemeId: string | null
  selectedSessionId: string | null
  onSelect: (phonemeId: string, sessionId: string) => void
}) {
  const { phonemes, columns, selectedPhonemeId, selectedSessionId, onSelect } = props

  const colCount = columns.length
  const gridColumns = `160px repeat(${colCount}, minmax(26px, 1fr))`

  return (
    <div className="cd-heatmap" role="region" aria-label="Phoneme accuracy heatmap">
      <div className="cd-heatmapRow cd-heatmapHeader" style={{ gridTemplateColumns: gridColumns }}>
        <div className="cd-heatmapHeaderCell cd-heatmapCorner">Phoneme</div>
        {columns.map((s) => (
          <div key={s.id} className="cd-heatmapHeaderCell">
            <div className={`cd-heatmapColLabel ${selectedSessionId === s.id ? 'isSelectedSession' : ''}`}>
              {s.label}
            </div>
          </div>
        ))}
      </div>

      {phonemes.map((p) => (
        <div
          key={p.id}
          className={`cd-heatmapRow ${selectedPhonemeId === p.id ? 'isSelectedRow' : ''}`}
          style={{ gridTemplateColumns: gridColumns }}
        >
          <button
            type="button"
            className={`cd-heatmapPhonemeBtn ${selectedPhonemeId === p.id ? 'isActive' : ''}`}
            onClick={() => {
              const s = columns[columns.length - 1]
              if (!s) return
              onSelect(p.id, s.id)
            }}
            title="Select phoneme"
          >
            {p.label}
          </button>

          {columns.map((s) => {
            const drill = s.drills[p.id]
            const attempts = drill?.attempts ?? 0
            const correct = drill?.correct ?? 0
            const uncertain = drill?.uncertain ?? 0
            const incorrect = drill?.incorrect ?? 0
            const accuracy = accuracyFromDrill({ attempts, correct })

            const tone = accuracyToTone(accuracy, attempts)

            // Clinician-friendly: single-color depth indicates accuracy band.
            // (No multi-color breakdown inside one cell.)
            const background = (() => {
              if (attempts <= 0 || accuracy === null) {
                return 'linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02))'
              }
              const alpha = 0.16 + accuracy * 0.55 // higher accuracy => deeper color
              if (tone === 'good') return `rgba(45, 212, 191, ${alpha.toFixed(3)})`
              if (tone === 'mid') return `rgba(192, 132, 252, ${alpha.toFixed(3)})`
              if (tone === 'warn') return `rgba(251, 191, 36, ${alpha.toFixed(3)})`
              return `rgba(251, 113, 133, ${alpha.toFixed(3)})`
            })()

            const isRow = selectedPhonemeId === p.id
            const isCol = selectedSessionId === s.id
            const isCellSelected = isRow && isCol

            const accuracyLabel = attempts > 0 && accuracy !== null ? `${Math.round(accuracy * 100)}%` : '—'

            const title = attempts > 0
              ? `${p.label} on ${s.label}\nAttempts: ${attempts}\nAccuracy: ${accuracyLabel}\nCorrect/Uncertain/Incorrect: ${correct}/${uncertain}/${incorrect}`
              : `${p.label} on ${s.label}\nNo attempts recorded.`

            return (
              <button
                key={`${p.id}-${s.id}`}
                type="button"
                className={[
                  'cd-heatmapCell',
                  `tone-${tone}`,
                  isRow ? 'isRow' : '',
                  isCol ? 'isCol' : '',
                  isCellSelected ? 'isCellSelected' : '',
                ].filter(Boolean).join(' ')}
                style={{ background }}
                onClick={() => onSelect(p.id, s.id)}
                title={title}
                aria-label={title}
              >
                {isCellSelected ? <span className="cd-heatmapCellSelectedText">{accuracyLabel}</span> : null}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}

