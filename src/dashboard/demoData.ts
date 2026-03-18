import type { DrillStats, Phoneme, PhonemeId, Patient, Session } from './types'

// Hardcoded demo patient + deterministic demo sessions.
// No backend: everything is generated locally from fixed parameters.
const PATIENT: Patient = {
  id: 'CHILD-204',
  name: 'Lea (Demo)',
  ageLabel: '4y 2m',
}

const PHONEMES: Phoneme[] = [
  { id: 'P', label: 'P' },
  { id: 'B', label: 'B' },
  { id: 'T', label: 'T' },
  { id: 'D', label: 'D' },
  { id: 'K', label: 'K' },
  { id: 'G', label: 'G' },
  { id: 'S', label: 'S' },
  { id: 'Z', label: 'Z' },
  { id: 'SH', label: 'SH' },
  { id: 'ZH', label: 'ZH' },
  { id: 'TH', label: 'TH' },
  { id: 'R', label: 'R' },
  { id: 'L', label: 'L' },
]

type PhonemeProfile = {
  id: PhonemeId
  label: string
  startAcc: number
  slopePerSession: number
  volatility: number
  attemptMultiplier: number
  limitedDataProbability: number
  uncertainBias: number
}

const PROFILES: PhonemeProfile[] = [
  // Improving phonemes
  { id: 'P', label: 'P', startAcc: 0.58, slopePerSession: 0.03, volatility: 0.03, attemptMultiplier: 1.05, limitedDataProbability: 0.05, uncertainBias: 0.45 },
  { id: 'D', label: 'D', startAcc: 0.62, slopePerSession: 0.025, volatility: 0.03, attemptMultiplier: 0.95, limitedDataProbability: 0.04, uncertainBias: 0.42 },
  { id: 'SH', label: 'SH', startAcc: 0.67, slopePerSession: 0.018, volatility: 0.035, attemptMultiplier: 1.0, limitedDataProbability: 0.25, uncertainBias: 0.5 },

  // Needs focus / worsening or stuck
  { id: 'K', label: 'K', startAcc: 0.61, slopePerSession: -0.005, volatility: 0.045, attemptMultiplier: 1.1, limitedDataProbability: 0.08, uncertainBias: 0.6 },
  { id: 'Z', label: 'Z', startAcc: 0.57, slopePerSession: 0.006, volatility: 0.04, attemptMultiplier: 0.9, limitedDataProbability: 0.12, uncertainBias: 0.58 },
  { id: 'R', label: 'R', startAcc: 0.52, slopePerSession: 0.008, volatility: 0.06, attemptMultiplier: 1.05, limitedDataProbability: 0.1, uncertainBias: 0.65 },

  // Plateau / stable but may be mid accuracy
  { id: 'T', label: 'T', startAcc: 0.74, slopePerSession: 0.0, volatility: 0.025, attemptMultiplier: 0.98, limitedDataProbability: 0.06, uncertainBias: 0.33 },
  { id: 'S', label: 'S', startAcc: 0.79, slopePerSession: -0.004, volatility: 0.02, attemptMultiplier: 1.0, limitedDataProbability: 0.04, uncertainBias: 0.28 },
  { id: 'TH', label: 'TH', startAcc: 0.66, slopePerSession: 0.01, volatility: 0.05, attemptMultiplier: 0.92, limitedDataProbability: 0.18, uncertainBias: 0.48 },

  // Consistently good
  { id: 'B', label: 'B', startAcc: 0.84, slopePerSession: -0.003, volatility: 0.018, attemptMultiplier: 0.85, limitedDataProbability: 0.03, uncertainBias: 0.22 },
  { id: 'G', label: 'G', startAcc: 0.81, slopePerSession: 0.002, volatility: 0.02, attemptMultiplier: 0.8, limitedDataProbability: 0.03, uncertainBias: 0.25 },
  { id: 'L', label: 'L', startAcc: 0.86, slopePerSession: 0.001, volatility: 0.017, attemptMultiplier: 0.82, limitedDataProbability: 0.03, uncertainBias: 0.2 },
  { id: 'ZH', label: 'ZH', startAcc: 0.7, slopePerSession: 0.006, volatility: 0.04, attemptMultiplier: 0.93, limitedDataProbability: 0.14, uncertainBias: 0.42 },
]

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

function formatISODateLocal(d: Date) {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function getStartOfLocalDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function gaussian(rng: () => number) {
  // Box–Muller transform
  let u = 0
  let v = 0
  while (u === 0) u = rng()
  while (v === 0) v = rng()
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v)
}

function toDrillStats(attempts: number, correctRate: number, uncertainBias: number, rng: () => number): DrillStats {
  if (attempts <= 0) {
    return { attempts: 0, correct: 0, uncertain: 0, incorrect: 0 }
  }

  const acc = clamp(correctRate, 0, 0.99)
  let correct = Math.round(acc * attempts)
  correct = clamp(correct, 0, attempts)
  const remaining = attempts - correct

  // When accuracy is lower, uncertain share tends to increase.
  const uncertainShare = clamp(0.1 + (1 - acc) * 0.35 + (uncertainBias - 0.45) * 0.08 + gaussian(rng) * 0.03, 0.03, 0.65)
  let uncertain = Math.round(uncertainShare * remaining)
  uncertain = clamp(uncertain, 0, remaining)

  const incorrect = remaining - uncertain
  return { attempts, correct, uncertain, incorrect }
}

// Session offsets from today (days). Hardcoded so the demo stays stable.
const SESSION_DAY_OFFSETS = [-45, -40, -36, -33, -29, -25, -22, -19, -16, -12, -10, -8, -7, -5, -3, -1]

function buildDemoSessions(): Session[] {
  const today = new Date()
  const startToday = getStartOfLocalDay(today)
  const rng = mulberry32(204)

  const profilesById = new Map(PROFILES.map((p) => [p.id, p]))

  const sessions: Session[] = []
  for (let i = 0; i < SESSION_DAY_OFFSETS.length; i++) {
    const offset = SESSION_DAY_OFFSETS[i]
    const sessionDate = new Date(startToday)
    sessionDate.setDate(sessionDate.getDate() + offset)

    const dateISO = formatISODateLocal(sessionDate)
    const label = new Intl.DateTimeFormat(undefined, { month: 'short', day: '2-digit' }).format(sessionDate)

    const drills: Record<PhonemeId, DrillStats> = {}

    for (const ph of PHONEMES) {
      const profile = profilesById.get(ph.id)!

      const baseAttempts = 10
      const wave = 0.85 + Math.sin((i / 3) * Math.PI) * 0.12 // slight periodicity
      const noiseAttempts = 0.85 + rng() * 0.45
      const limitedEvent = rng() < profile.limitedDataProbability

      // If limited, reduce attempts aggressively on some sessions.
      let attempts = Math.round(baseAttempts * profile.attemptMultiplier * wave * noiseAttempts)
      attempts = clamp(attempts, 0, 18)

      if (limitedEvent && ph.id !== 'P') {
        attempts = Math.round(attempts * (0.15 + rng() * 0.35))
      }

      // Occasionally, the drill wasn't done for that phoneme in that session.
      if (attempts > 0 && rng() < 0.05) {
        attempts = 0
      }

      // Accuracy evolves per phoneme profile.
      const stepEffect = profile.startAcc + profile.slopePerSession * i
      const accNoise = gaussian(rng) * profile.volatility
      const sessionNoise = gaussian(rng) * (profile.volatility * 0.45)
      const correctRate = clamp(stepEffect + accNoise + sessionNoise, 0.18, 0.97)

      drills[ph.id] = toDrillStats(attempts, correctRate, profile.uncertainBias, rng)
    }

    sessions.push({
      id: `S-${dateISO}`,
      dateISO,
      label,
      drills,
    })
  }

  return sessions.sort((a, b) => a.dateISO.localeCompare(b.dateISO))
}

export const demoPatient = PATIENT
export const demoPhonemes = PHONEMES
export const demoSessions = buildDemoSessions()

