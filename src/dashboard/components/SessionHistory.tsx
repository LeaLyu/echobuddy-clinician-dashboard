import type { Phoneme, Session } from '../types'
import { formatISOFull } from '../format'

function sessionAccuracy(phonemes: Phoneme[], session: Session) {
  let att = 0
  let cor = 0
  for (const p of phonemes) {
    const drill = session.drills[p.id]
    if (!drill || drill.attempts <= 0) continue
    att += drill.attempts
    cor += drill.correct
  }
  return att > 0 ? cor / att : 0
}

export default function SessionHistory(props: {
  phonemes: Phoneme[]
  sessions: Session[]
  selectedSessionId: string | null
  onSelectSession: (sessionId: string) => void
}) {
  const { phonemes, sessions, selectedSessionId, onSelectSession } = props
  const items = sessions.slice(-7).reverse() // newest first

  return (
    <div className="cd-sessions">
      <div className="cd-sessionsList">
        {items.map((s) => {
          const acc = sessionAccuracy(phonemes, s)
          const isSel = selectedSessionId === s.id
          return (
            <button
              key={s.id}
              type="button"
              className={`cd-sessionItem ${isSel ? 'isSelected' : ''}`}
              onClick={() => onSelectSession(s.id)}
              title={formatISOFull(s.dateISO)}
            >
              <div className="cd-sessionTop">
                <div className="cd-sessionDate cd-mono">{s.label}</div>
                <div className="cd-sessionAcc">
                  <span className="cd-badge">{Math.round(acc * 100)}%</span>
                </div>
              </div>
              <div className="cd-sessionMeta">
                <span className="cd-muted">Drills:</span>{' '}
                <span className="cd-mono">{phonemes.filter((p) => (s.drills[p.id]?.attempts ?? 0) > 0).length} phonemes</span>
              </div>
            </button>
          )
        })}
      </div>
      <div className="cd-emptyHint">Select a recent session to contextualize phoneme heatmap.</div>
    </div>
  )
}

