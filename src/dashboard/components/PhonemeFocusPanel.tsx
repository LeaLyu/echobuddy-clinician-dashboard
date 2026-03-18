import type { Phoneme, Session, PhonemeId } from '../types'
import type { PhonemeTrend } from '../metrics'
import { formatISOShort } from '../format'

function drillFor(session: Session | null, phonemeId: PhonemeId) {
  if (!session) return null
  return session.drills[phonemeId] ?? null
}

function pct(n: number, denom: number) {
  if (!denom) return 0
  return n / denom
}

export default function PhonemeFocusPanel(props: {
  phoneme: Phoneme | null
  selectedSession: Session | null
  visibleSessions: Session[]
  trend: PhonemeTrend | null
  isPinned: boolean
  onTogglePin: (phonemeId: PhonemeId) => void
}) {
  const { phoneme, selectedSession, visibleSessions, trend, isPinned, onTogglePin } = props

  const phonemeId = phoneme?.id ?? null
  const selectedDrill = phonemeId ? drillFor(selectedSession, phonemeId) : null

  const lastN = visibleSessions.slice(-5).reverse()

  const accuracy = trend ? trend.accuracy : null

  return (
    <div className="cd-phonemeFocus">
      <div className="cd-phonemeFocusHeader">
        <div>
          <div className="cd-panelTitle">Phoneme Focus</div>
          <div className="cd-phonemeFocusSub">
            {phoneme ? (
              <>
                <span className="cd-strong">{phoneme.label}</span> detail and drill breakdown
              </>
            ) : (
              <span className="cd-muted">Select a phoneme from the heatmap.</span>
            )}
          </div>
        </div>

        {phoneme ? (
          <button
            type="button"
            className={`cd-pinBtn cd-pinBtnLg ${isPinned ? 'isOn' : ''}`}
            onClick={() => onTogglePin(phoneme.id)}
            aria-label={isPinned ? 'Unpin phoneme' : 'Pin phoneme'}
          >
            {isPinned ? 'Pinned for next session' : 'Pin for next session'}
          </button>
        ) : null}
      </div>

      {phoneme && selectedDrill ? (
        <div className="cd-phonemeFocusGrid">
          <div className="cd-breakdown">
            <div className="cd-breakdownTitle">
              {selectedSession?.label ?? 'Selected session'} drill breakdown
            </div>
            <div className="cd-breakdownRow">
              <div className="cd-breakdownLabel">Accuracy</div>
              <div className="cd-breakdownValue">
                {selectedDrill.attempts > 0 ? `${Math.round((selectedDrill.correct / selectedDrill.attempts) * 100)}%` : '—'}
              </div>
            </div>
            <div className="cd-breakdownBars" aria-label="Correct/Uncertain/Incorrect ratio">
              {(() => {
                const total = Math.max(1, selectedDrill.attempts)
                const a = pct(selectedDrill.correct, total)
                const b = pct(selectedDrill.uncertain, total)
                const c = pct(selectedDrill.incorrect, total)
                const parts = [
                  { key: 'good', v: a, label: 'Correct', color: 'rgba(45,212,191,0.92)' },
                  { key: 'unc', v: b, label: 'Uncertain', color: 'rgba(251,191,36,0.92)' },
                  { key: 'bad', v: c, label: 'Incorrect', color: 'rgba(251,113,133,0.92)' },
                ].filter((x) => x.v > 0.001)

                let acc = 0
                return parts.map((p) => {
                  const startPct = acc
                  acc += p.v
                  return (
                    <div
                      key={p.key}
                      className="cd-breakdownPart"
                      style={{
                        left: `${startPct * 100}%`,
                        width: `${p.v * 100}%`,
                        background: p.color,
                      }}
                      title={`${p.label}: ${Math.round(p.v * 100)}%`}
                    />
                  )
                })
              })()}
              <div className="cd-breakdownOutline" />
            </div>

            <div className="cd-breakdownCounts cd-mono">
              <span>Correct: {selectedDrill.correct}</span> <span>Uncertain: {selectedDrill.uncertain}</span>{' '}
              <span>Incorrect: {selectedDrill.incorrect}</span>
            </div>
          </div>

          <div className="cd-focusStats">
            <div className="cd-breakdownTitle">Recent stability & trend</div>
            <div className="cd-focusStat">
              <span className="cd-muted">Avg accuracy</span>
              <span className="cd-strong">{accuracy !== null ? `${Math.round(accuracy * 100)}%` : '—'}</span>
            </div>
            <div className="cd-focusStat">
              <span className="cd-muted">Trend</span>
              <span className="cd-strong cd-mono">
                {trend ? `${trend.slopePerSession >= 0 ? '+' : ''}${(trend.slopePerSession * 100).toFixed(1)} pts/session` : '—'}
              </span>
            </div>
            <div className="cd-focusStat">
              <span className="cd-muted">Consistency</span>
              <span className="cd-strong">
                {trend
                  ? trend.volatility <= 0.07
                    ? 'Stable'
                    : trend.volatility <= 0.1
                      ? 'Moderate variability'
                      : 'Variable'
                  : '—'}
              </span>
            </div>
            <div className="cd-focusStat">
              <span className="cd-muted">Data volume</span>
              <span className="cd-strong cd-mono">{trend ? `${trend.attemptsTotal} attempts` : '—'}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="cd-emptyState">No drill recorded for this phoneme in the selected session.</div>
      )}

      <div className="cd-recentMiniList">
        <div className="cd-breakdownTitle">Last 5 sessions (accuracy)</div>
        <div className="cd-miniRows">
          {phonemeId ? (
            lastN.map((s) => {
              const drill = s.drills[phonemeId]
              const att = drill?.attempts ?? 0
              const acc = att > 0 ? drill.correct / att : null
              const isSel = selectedSession?.id === s.id
              return (
                <div key={s.id} className={`cd-miniRow ${isSel ? 'isSelected' : ''}`}>
                  <div className="cd-miniDate cd-mono">{formatISOShort(s.dateISO)}</div>
                  <div className="cd-miniAcc">
                    {acc !== null ? `${Math.round(acc * 100)}%` : '—'}
                    <span className="cd-miniAttempts cd-mono">{att > 0 ? `${att} att` : 'no att'}</span>
                  </div>
                </div>
              )
            })
          ) : (
            <div className="cd-muted">Select a phoneme to populate the list.</div>
          )}
        </div>
      </div>
    </div>
  )
}

