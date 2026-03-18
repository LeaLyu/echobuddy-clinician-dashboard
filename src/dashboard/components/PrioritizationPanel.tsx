import type { DashboardMetrics } from '../metrics'
import type { PhonemeId } from '../types'

function formatSlope(slopePerSession: number) {
  const pctPoints = slopePerSession * 100
  const sign = pctPoints > 0 ? '+' : ''
  return `${sign}${pctPoints.toFixed(1)}`
}

export default function PrioritizationPanel(props: {
  categories: DashboardMetrics['categories']
  nextFocus: DashboardMetrics['nextFocusPhonemes']
  selectedPhonemeId: string | null
  pinnedPhonemes: PhonemeId[]
  onSelectPhoneme: (phonemeId: PhonemeId) => void
  onTogglePin: (phonemeId: PhonemeId) => void
}) {
  const { categories, nextFocus, selectedPhonemeId, pinnedPhonemes, onSelectPhoneme, onTogglePin } = props

  const isPinned = (id: PhonemeId) => pinnedPhonemes.includes(id)

  return (
    <div className="cd-prio">
      <div className="cd-prioNext">
        <div className="cd-prioSectionTitle">Next session focus</div>
        <div className="cd-prioNextGrid">
          {nextFocus.map((p) => (
            <button
              key={p.phonemeId}
              type="button"
              className={`cd-focusCard ${selectedPhonemeId === p.phonemeId ? 'isSelected' : ''} ${isPinned(p.phonemeId) ? 'isPinned' : ''}`}
              onClick={() => onSelectPhoneme(p.phonemeId)}
              title={p.reason}
            >
              <div className="cd-focusCardTop">
                <div className="cd-focusLabel">{p.label}</div>
                <div className="cd-focusScore cd-mono">{Math.round(p.score * 100) / 100}</div>
              </div>
              <div className="cd-focusReason">{p.reason}</div>
              <div className="cd-focusActions">
                <button
                  type="button"
                  className={`cd-pinBtn ${isPinned(p.phonemeId) ? 'isOn' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onTogglePin(p.phonemeId)
                  }}
                  aria-label={isPinned(p.phonemeId) ? `Unpin ${p.label}` : `Pin ${p.label}`}
                >
                  {isPinned(p.phonemeId) ? 'Pinned' : 'Pin'}
                </button>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="cd-prioList">
        {categories.map((cat) => (
          <div key={cat.key} className="cd-prioCat">
            <div className="cd-prioCatHeader">
              <div className="cd-prioCatTitle">{cat.title}</div>
              <div className="cd-prioCatCount cd-mono">{cat.items.length}</div>
            </div>
            <div className="cd-prioCatDesc">{cat.description}</div>
            <div className="cd-prioItems">
              {cat.items.slice(0, 6).map((it) => {
                const pinned = isPinned(it.phonemeId)
                const isSel = selectedPhonemeId === it.phonemeId
                const slopePctPoints = it.slopePerSession * 100
                const slopeTone = slopePctPoints > 0.2 ? 'good' : slopePctPoints < -0.2 ? 'bad' : 'neutral'

                return (
                  <button
                    key={it.phonemeId}
                    type="button"
                    className={`cd-prioItem ${isSel ? 'isSelected' : ''} ${pinned ? 'isPinned' : ''}`}
                    onClick={() => onSelectPhoneme(it.phonemeId)}
                    title={`Accuracy ${Math.round(it.accuracy * 100)}%, Attempts ${it.attempts}`}
                  >
                    <div className="cd-prioItemLeft">
                      <div className="cd-prioPhoneme">{it.label}</div>
                      <div className="cd-prioMeta">
                        <span className="cd-badge">{Math.round(it.accuracy * 100)}%</span>
                        <span className={`cd-slope tone-${slopeTone}`}>{formatSlope(it.slopePerSession)}</span>
                      </div>
                    </div>
                    <div className="cd-prioItemRight">
                      <div className="cd-prioTiny cd-mono">{it.attempts} att</div>
                      <button
                        type="button"
                        className={`cd-prioPinMini ${pinned ? 'isOn' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          onTogglePin(it.phonemeId)
                        }}
                        aria-label={pinned ? `Unpin ${it.label}` : `Pin ${it.label}`}
                      >
                        {pinned ? '★' : '☆'}
                      </button>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

