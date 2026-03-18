import { useMemo, useState } from 'react'
import type { PhonemeId, Session, TimeRange } from './types'
import { demoPatient, demoPhonemes, demoSessions } from './demoData'
import { computeDashboardMetrics } from './metrics'
import Panel from './components/Panel'
import SegmentedControl from './components/SegmentedControl'
import KpiCard from './components/KpiCard'
import PhonemeHeatmap from './components/PhonemeHeatmap'
import PrioritizationPanel from './components/PrioritizationPanel'
import TrendOverviewPanel from './components/TrendOverviewPanel'
import SessionHistory from './components/SessionHistory'
import PhonemeFocusPanel from './components/PhonemeFocusPanel'
import type { PhonemeTrend } from './metrics'
import { formatISOShort } from './format'
import './dashboard.css'

function getPracticeBars(sessions: Session[], days: number) {
  const today = new Date()
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1))

  const set = new Set<string>(sessions.map((s) => s.dateISO))
  const bars: Array<{ dateISO: string; practiced: boolean }> = []
  for (let i = 0; i < days; i++) {
    const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
    bars.push({ dateISO: iso, practiced: set.has(iso) })
  }
  return bars
}

function getPhonemeSeries(phonemeId: PhonemeId, sessions: Session[]) {
  return sessions.map((s) => {
    const drill = s.drills[phonemeId]
    const attempts = drill?.attempts ?? 0
    const acc = attempts > 0 ? drill.correct / attempts : null
    return { label: s.label, accuracy: acc }
  })
}

export default function ClinicianDashboard() {
  const [timeRange, setTimeRange] = useState<TimeRange>('30d')
  const [activeSection, setActiveSection] = useState<'dashboard' | 'session_review' | 'care_planning'>('dashboard')

  const metrics7 = useMemo(() => computeDashboardMetrics({ phonemes: demoPhonemes, sessions: demoSessions, timeRange: '7d' }), [])
  const metrics30 = useMemo(() => computeDashboardMetrics({ phonemes: demoPhonemes, sessions: demoSessions, timeRange: '30d' }), [])
  const metrics = useMemo(() => computeDashboardMetrics({ phonemes: demoPhonemes, sessions: demoSessions, timeRange }), [timeRange])

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(() => metrics30.visibleSessions[metrics30.visibleSessions.length - 1]?.id ?? null)
  const [selectedPhonemeId, setSelectedPhonemeId] = useState<PhonemeId | null>(() => metrics30.nextFocusPhonemes[0]?.phonemeId ?? null)
  const [pinnedPhonemes, setPinnedPhonemes] = useState<PhonemeId[]>([])

  const visibleSessions = metrics.visibleSessions
  const lastVisible = visibleSessions[visibleSessions.length - 1] ?? null

  const columns = visibleSessions.slice(-8)

  const selectedSession = selectedSessionId ? visibleSessions.find((s) => s.id === selectedSessionId) ?? null : null
  const selectedPhoneme = selectedPhonemeId ? demoPhonemes.find((p) => p.id === selectedPhonemeId) ?? null : null

  const phonemeTrend: PhonemeTrend | null = selectedPhonemeId ? metrics.phonemeTrends[selectedPhonemeId] ?? null : null

  const practiceBars = useMemo(() => getPracticeBars(demoSessions, 14), [])

  const heatmapColumnsToUse = columns.length ? columns : visibleSessions.slice(-8)
  const overallTrend = metrics.overallTrend.slice(-12).map((p) => ({ label: p.label, accuracy: p.accuracy }))

  const phonemeSeriesSessions = visibleSessions.slice(-10)
  const phonemeSeries = selectedPhonemeId ? getPhonemeSeries(selectedPhonemeId, phonemeSeriesSessions) : []

  const togglePin = (id: PhonemeId) => {
    setPinnedPhonemes((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const isPinned = (id: PhonemeId) => pinnedPhonemes.includes(id)

  type Tone = 'good' | 'warn' | 'bad' | 'neutral'
  const toneFor = (ratio: number, goodAt: number, warnAt: number): Tone => {
    if (ratio >= goodAt) return 'good'
    if (ratio >= warnAt) return 'warn'
    return 'bad'
  }

  const summaryCards: Array<{ label: string; value: string; hint: string; tone: Tone }> = [
    { label: '7-day adherence', value: `${Math.round(metrics7.adherenceRatio * 100)}%`, hint: `Practiced days: ${metrics7.adherencePracticedDays.length}/7`, tone: toneFor(metrics7.adherenceRatio, 0.7, 0.5) },
    { label: '30-day adherence', value: `${Math.round(metrics30.adherenceRatio * 100)}%`, hint: `Practiced days: ${metrics30.adherencePracticedDays.length}/30`, tone: toneFor(metrics30.adherenceRatio, 0.7, 0.5) },
    { label: 'Overall accuracy', value: `${Math.round(metrics30.overallAccuracy * 100)}%`, hint: 'Weighted by attempts', tone: toneFor(metrics30.overallAccuracy, 0.8, 0.7) },
    { label: 'Stability / consistency', value: `${Math.round(metrics30.stabilityRatio * 100)}%`, hint: 'Stable phonemes in 30d window', tone: toneFor(metrics30.stabilityRatio, 0.65, 0.45) },
    { label: 'Phoneme coverage', value: `${Math.round(metrics30.phonemeCoverageRatio * 100)}%`, hint: 'Enough attempts per phoneme', tone: toneFor(metrics30.phonemeCoverageRatio, 0.75, 0.55) },
  ]

  const onHeatmapSelect = (phonemeId: PhonemeId, sessionId: string) => {
    setSelectedPhonemeId(phonemeId)
    setSelectedSessionId(sessionId)
  }

  // If selected session is outside the current heatmap columns, keep it for focus panel,
  // but heatmap highlight uses only the columns.
  const heatmapSelectedSessionId = heatmapColumnsToUse.some((s) => s.id === selectedSessionId) ? selectedSessionId : heatmapColumnsToUse[heatmapColumnsToUse.length - 1]?.id ?? null

  const pinnedCount = pinnedPhonemes.length

  return (
    <div className="cd-dashboard">
      <aside className="cd-sidebar" aria-label="Navigation">
        <div className="cd-brand">
          <div className="cd-brandMark">CT</div>
          <div className="cd-brandText">
            <div className="cd-brandName">EchoBuddy</div>
            <div className="cd-brandSub">therapist side</div>
          </div>
        </div>

        <nav className="cd-nav">
          <button type="button" className={`cd-navItem ${activeSection === 'dashboard' ? 'isActive' : ''}`} onClick={() => setActiveSection('dashboard')}>
            <div className="cd-navDot" />
            Dashboard
          </button>
          <button type="button" className={`cd-navItem ${activeSection === 'session_review' ? 'isActive' : ''}`} onClick={() => setActiveSection('session_review')}>
            <div className="cd-navDot" />
            Session review
          </button>
          <button type="button" className={`cd-navItem ${activeSection === 'care_planning' ? 'isActive' : ''}`} onClick={() => setActiveSection('care_planning')}>
            <div className="cd-navDot" />
            Care planning
          </button>
        </nav>

        <div className="cd-sidebarFooter">
          <div className="cd-sidebarFootRow">
            Pinned: <span className="cd-mono cd-strong">{pinnedCount}</span>
          </div>
          {metrics.lastPracticeISO ? (
            <div className="cd-sidebarFootRow cd-muted">Last practice: {formatISOShort(metrics.lastPracticeISO)}</div>
          ) : (
            <div className="cd-sidebarFootRow cd-muted">No recent practice</div>
          )}
        </div>
      </aside>

      <main className="cd-main">
        <div className="cd-topbar">
          <div>
            <div className="cd-patientName">{demoPatient.name}</div>
          </div>

          <div className="cd-topbarRight">
            <div className="cd-topbarLabel cd-muted">Time range</div>
            <SegmentedControl
              value={timeRange}
              ariaLabel="Select time range"
              options={[
                { value: '7d', label: '7d' },
                { value: '30d', label: '30d' },
                { value: 'all', label: 'All' },
              ]}
              onChange={(v) => setTimeRange(v as TimeRange)}
            />
          </div>
        </div>

        {activeSection === 'dashboard' ? (
          <>
            <section className="cd-summaryGrid" aria-label="Summary KPIs">
              {summaryCards.map((c) => (
                <KpiCard key={c.label} label={c.label} value={c.value} hint={c.hint} tone={c.tone} />
              ))}
            </section>

            <div className="cd-grid1">
              <Panel
                title="Phoneme-level performance"
                subtitle="Accuracy heatmap + breakdown"
                right={
                  <div className="cd-muted cd-mono">
                    Coverage: {Math.round(metrics.phonemeCoverageRatio * 100)}%
                  </div>
                }
              >
                <div className="cd-heatmapWithPrio">
                  <PhonemeHeatmap
                    phonemes={demoPhonemes}
                    columns={heatmapColumnsToUse}
                    selectedPhonemeId={selectedPhonemeId}
                    selectedSessionId={heatmapSelectedSessionId}
                    onSelect={onHeatmapSelect}
                  />

                  <div className="cd-prioBelowHeatmap" aria-label="Prioritization cards">
                    <PrioritizationPanel
                      categories={metrics.categories}
                      nextFocus={metrics.nextFocusPhonemes}
                      selectedPhonemeId={selectedPhonemeId}
                      pinnedPhonemes={pinnedPhonemes}
                      onSelectPhoneme={(id) => setSelectedPhonemeId(id)}
                      onTogglePin={togglePin}
                    />
                  </div>
                </div>
              </Panel>
            </div>
          </>
        ) : null}

        {activeSection === 'session_review' ? (
          <div className="cd-grid2 cd-bottomGrid">
            <Panel title="Trends & adherence" subtitle="Quick clinical view, not a full log">
              <TrendOverviewPanel
                overallTrend={overallTrend}
                phonemeLabel={selectedPhoneme ? selectedPhoneme.label : undefined}
                phonemeSeries={phonemeSeries}
                practiceBars={practiceBars}
              />
            </Panel>

            <Panel title="Recent sessions" subtitle="Context for recent fluctuation" className="cd-colNarrow">
              <SessionHistory
                phonemes={demoPhonemes}
                sessions={visibleSessions}
                selectedSessionId={selectedSessionId}
                onSelectSession={(id) => setSelectedSessionId(id)}
              />
            </Panel>
          </div>
        ) : null}

        {activeSection === 'care_planning' ? (
          <div className="cd-grid1">
            <Panel title="Phoneme detail for planning" subtitle="Use this to pick targets for the next session">
              <PhonemeFocusPanel
                phoneme={selectedPhoneme}
                selectedSession={selectedSession ?? lastVisible}
                visibleSessions={visibleSessions}
                trend={phonemeTrend}
                isPinned={selectedPhonemeId ? isPinned(selectedPhonemeId) : false}
                onTogglePin={togglePin}
              />
            </Panel>
          </div>
        ) : null}
      </main>
    </div>
  )
}

