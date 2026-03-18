import type { DrillStats, PhonemeId, Session, TimeRange } from './types'
import type { Phoneme } from './types'

export type PhonemePoint = {
  phonemeId: PhonemeId
  accuracy: number | null
  attempts: number
}

export type PhonemeTrend = {
  phonemeId: PhonemeId
  accuracy: number
  attemptsTotal: number
  slopePerSession: number // linear slope across recent sessions
  volatility: number // stddev of accuracy points
  points: number
}

export type PrioritizationCategoryKey = 'needs_focus' | 'plateau' | 'improving' | 'limited_data'

export type PrioritizationCategory = {
  key: PrioritizationCategoryKey
  title: string
  description: string
  items: Array<{
    phonemeId: PhonemeId
    label: string
    accuracy: number
    attempts: number
    slopePerSession: number
    volatility: number
  }>
}

export type DashboardMetrics = {
  timeRange: TimeRange
  visibleSessions: Session[]
  adherenceDays: number
  adherenceRatio: number
  adherencePracticedDays: string[] // ISO dates
  overallAccuracy: number
  stabilityRatio: number // 0..1, percent of phonemes considered stable
  phonemeCoverageRatio: number
  totalAttempts: number
  lastPracticeISO: string | null
  overallTrend: Array<{ sessionId: string; dateISO: string; label: string; accuracy: number }>
  phonemeTrends: Record<PhonemeId, PhonemeTrend>
  categories: PrioritizationCategory[]
  nextFocusPhonemes: Array<{ phonemeId: PhonemeId; label: string; reason: string; score: number }>
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

function getStartOfLocalDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function addDays(d: Date, days: number) {
  const out = new Date(d)
  out.setDate(out.getDate() + days)
  return out
}

function daysBetweenInclusive(start: Date, end: Date) {
  const diff = end.getTime() - start.getTime()
  return Math.floor(diff / (1000 * 60 * 60 * 24)) + 1
}

function parseISODateLocal(iso: string) {
  const [y, m, d] = iso.split('-').map((s) => Number(s))
  return new Date(y, m - 1, d)
}

function mean(nums: number[]) {
  if (nums.length === 0) return 0
  return nums.reduce((a, b) => a + b, 0) / nums.length
}

function stddev(nums: number[]) {
  if (nums.length <= 1) return 0
  const m = mean(nums)
  const variance = nums.reduce((acc, n) => acc + (n - m) ** 2, 0) / (nums.length - 1)
  return Math.sqrt(variance)
}

function linearSlope(xs: number[], ys: number[]) {
  // Simple least squares slope. Return 0 when not enough points.
  if (xs.length < 2) return 0
  const xMean = mean(xs)
  const yMean = mean(ys)
  let num = 0
  let den = 0
  for (let i = 0; i < xs.length; i++) {
    const dx = xs[i] - xMean
    num += dx * (ys[i] - yMean)
    den += dx * dx
  }
  if (den === 0) return 0
  return num / den
}

function drillAccuracy(drill: DrillStats) {
  if (!drill.attempts || drill.attempts <= 0) return null
  return drill.correct / drill.attempts
}

export function computeDashboardMetrics(args: {
  phonemes: Phoneme[]
  sessions: Session[]
  timeRange: TimeRange
}): DashboardMetrics {
  const { phonemes, sessions, timeRange } = args
  const today = new Date()
  const startToday = getStartOfLocalDay(today)

  let start: Date
  let days: number
  if (timeRange === '7d') {
    days = 7
    start = addDays(startToday, -(days - 1))
  } else if (timeRange === '30d') {
    days = 30
    start = addDays(startToday, -(days - 1))
  } else {
    days = 45
    // large enough: include all demo sessions
    start = addDays(startToday, -60)
  }
  const end = startToday

  const visibleSessions = sessions.filter((s) => {
    const d = parseISODateLocal(s.dateISO)
    return d.getTime() >= start.getTime() && d.getTime() <= end.getTime()
  })

  const practicedDaySet = new Set<string>()
  for (const s of visibleSessions) practicedDaySet.add(s.dateISO)

  const adherenceDays = daysBetweenInclusive(start, end)
  const adherencePracticedDays = Array.from(practicedDaySet).sort()
  const adherenceRatio = adherenceDays > 0 ? clamp(practicedDaySet.size / adherenceDays, 0, 1) : 0

  // Overall accuracy weighted by attempts.
  let totalAttempts = 0
  let totalCorrect = 0
  for (const s of visibleSessions) {
    for (const p of phonemes) {
      const drill = s.drills[p.id]
      if (!drill || drill.attempts <= 0) continue
      totalAttempts += drill.attempts
      totalCorrect += drill.correct
    }
  }
  const overallAccuracy = totalAttempts > 0 ? clamp(totalCorrect / totalAttempts, 0, 1) : 0

  // Phoneme coverage: phonemes with enough attempts.
  const minAttemptsForCoverage = 18
  let covered = 0
  for (const p of phonemes) {
    let attemptsSum = 0
    for (const s of visibleSessions) {
      const drill = s.drills[p.id]
      attemptsSum += drill?.attempts ?? 0
    }
    if (attemptsSum >= minAttemptsForCoverage) covered++
  }
  const phonemeCoverageRatio = phonemes.length > 0 ? covered / phonemes.length : 0

  const lastPracticeISO = visibleSessions.length > 0 ? visibleSessions[visibleSessions.length - 1]!.dateISO : null

  // Build per-phoneme trend stats.
  const recentSessionLimit = 8
  const perPhoneme = {} as Record<PhonemeId, PhonemeTrend>
  for (const p of phonemes) {
    const recent = visibleSessions.slice(-recentSessionLimit)
    const points: number[] = []
    const xs: number[] = []
    let attemptsTotal = 0

    for (let i = 0; i < recent.length; i++) {
      const s = recent[i]!
      const drill = s.drills[p.id]
      attemptsTotal += drill?.attempts ?? 0
      const acc = drillAccuracy(drill)
      if (acc === null) continue
      points.push(acc)
      xs.push(points.length - 1)
    }

    const accuracy = points.length ? mean(points) : 0
    const volatility = points.length ? stddev(points) : 0
    const slopePerSession = linearSlope(xs, points)

    perPhoneme[p.id] = {
      phonemeId: p.id,
      accuracy,
      attemptsTotal,
      slopePerSession,
      volatility,
      points: points.length,
    }
  }

  // Overall stability: proportion of phonemes with low volatility.
  const volatilityThreshold = 0.07
  const minAttemptsForStability = 22
  let stableCount = 0
  for (const p of phonemes) {
    const t = perPhoneme[p.id]!
    if (t.attemptsTotal >= minAttemptsForStability && t.volatility <= volatilityThreshold) stableCount++
  }
  const stabilityRatio = phonemes.length > 0 ? stableCount / phonemes.length : 0

  // Overall trend per visible session (weighted by attempts).
  const overallTrend = visibleSessions.map((s) => {
    let att = 0
    let cor = 0
    for (const p of phonemes) {
      const drill = s.drills[p.id]
      if (!drill || drill.attempts <= 0) continue
      att += drill.attempts
      cor += drill.correct
    }
    const accuracy = att > 0 ? clamp(cor / att, 0, 1) : 0
    return { sessionId: s.id, dateISO: s.dateISO, label: s.label, accuracy }
  })

  // Prioritization categories.
  const limitedAttemptsThreshold = timeRange === '7d' ? 26 : 36
  const limitedPointsThreshold = 4

  const categoriesMap: Record<PrioritizationCategoryKey, PrioritizationCategory> = {
    needs_focus: {
      key: 'needs_focus',
      title: 'Needs Focus',
      description: 'Low accuracy + insufficient improvement.',
      items: [],
    },
    plateau: {
      key: 'plateau',
      title: 'Plateau',
      description: 'Stable but not improving fast enough.',
      items: [],
    },
    improving: {
      key: 'improving',
      title: 'Improving',
      description: 'Positive trend; keep reinforcing.',
      items: [],
    },
    limited_data: {
      key: 'limited_data',
      title: 'Limited Data',
      description: 'Not enough attempts to judge reliably.',
      items: [],
    },
  }

  const slopeEps = 0.012
  for (const p of phonemes) {
    const t = perPhoneme[p.id]!
    const accuracy = t.accuracy
    const attempts = t.attemptsTotal
    const volatility = t.volatility
    const slope = t.slopePerSession

    if (attempts < limitedAttemptsThreshold || t.points < limitedPointsThreshold) {
      categoriesMap.limited_data.items.push({
        phonemeId: p.id,
        label: p.label,
        accuracy,
        attempts,
        slopePerSession: slope,
        volatility,
      })
      continue
    }

    const isLow = accuracy < 0.7
    const isHigh = accuracy >= 0.8
    const isImproving = slope > slopeEps
    const isPlateau = Math.abs(slope) <= slopeEps

    if (isLow && !isImproving) {
      categoriesMap.needs_focus.items.push({
        phonemeId: p.id,
        label: p.label,
        accuracy,
        attempts,
        slopePerSession: slope,
        volatility,
      })
    } else if (!isLow && !isHigh && isPlateau && volatility <= 0.09) {
      categoriesMap.plateau.items.push({
        phonemeId: p.id,
        label: p.label,
        accuracy,
        attempts,
        slopePerSession: slope,
        volatility,
      })
    } else if (isImproving && accuracy < 0.87) {
      categoriesMap.improving.items.push({
        phonemeId: p.id,
        label: p.label,
        accuracy,
        attempts,
        slopePerSession: slope,
        volatility,
      })
    } else if (isLow && isImproving) {
      // Still low but improving: treat as improving for next steps.
      categoriesMap.improving.items.push({
        phonemeId: p.id,
        label: p.label,
        accuracy,
        attempts,
        slopePerSession: slope,
        volatility,
      })
    } else if (isPlateau && volatility > 0.09) {
      // Volatile phonemes aren't good candidates to focus without extra stability work.
      categoriesMap.needs_focus.items.push({
        phonemeId: p.id,
        label: p.label,
        accuracy,
        attempts,
        slopePerSession: slope,
        volatility,
      })
    }
  }

  // Sort within categories.
  categoriesMap.needs_focus.items.sort((a, b) => (a.accuracy - b.accuracy) || (a.volatility - b.volatility))
  categoriesMap.plateau.items.sort((a, b) => (b.accuracy - a.accuracy) || Math.abs(b.slopePerSession) - Math.abs(a.slopePerSession))
  categoriesMap.improving.items.sort((a, b) => (b.slopePerSession - a.slopePerSession) || (a.accuracy - b.accuracy))
  categoriesMap.limited_data.items.sort((a, b) => (a.attempts - b.attempts) || (b.accuracy - a.accuracy))

  const categories: PrioritizationCategory[] = [
    categoriesMap.needs_focus,
    categoriesMap.plateau,
    categoriesMap.improving,
    categoriesMap.limited_data,
  ]

  // Next focus: prioritize low accuracy + negative/flat slope + high recent volatility.
  const scored = phonemes
    .map((p) => {
      const t = perPhoneme[p.id]!
      const accuracyPenalty = (1 - t.accuracy) * 1.15
      const slopePenalty = clamp((-t.slopePerSession) * 7, 0, 0.6) // penalize falling or flat
      const volPenalty = clamp((t.volatility - 0.05) * 1.4, 0, 0.55)
      const dataPenalty = clamp((limitedAttemptsThreshold - t.attemptsTotal) / limitedAttemptsThreshold, 0, 1) * 0.3
      const score = accuracyPenalty + slopePenalty + volPenalty + dataPenalty
      return { phonemeId: p.id, label: p.label, score }
    })
    .sort((a, b) => b.score - a.score)

  const nextFocusPhonemes = scored.slice(0, 3).map((x) => {
    const t = perPhoneme[x.phonemeId]!
    const reasonParts: string[] = []
    if (t.accuracy < 0.7) reasonParts.push('low accuracy')
    if (t.slopePerSession < slopeEps) reasonParts.push('stagnating')
    if (t.volatility > 0.09) reasonParts.push('inconsistent')
    if (t.attemptsTotal < limitedAttemptsThreshold) reasonParts.push('limited data')
    return {
      phonemeId: x.phonemeId,
      label: x.label,
      score: x.score,
      reason: reasonParts.length ? reasonParts.join(', ') : 'needs monitoring',
    }
  })

  return {
    timeRange,
    visibleSessions,
    adherenceDays,
    adherenceRatio,
    adherencePracticedDays,
    overallAccuracy,
    stabilityRatio,
    phonemeCoverageRatio,
    totalAttempts,
    lastPracticeISO,
    overallTrend,
    phonemeTrends: perPhoneme,
    categories,
    nextFocusPhonemes,
  }
}

