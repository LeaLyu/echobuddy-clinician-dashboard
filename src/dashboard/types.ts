export type TimeRange = '7d' | '30d' | 'all'

export type PhonemeId = string

export type Phoneme = {
  id: PhonemeId
  label: string
}

export type DrillStats = {
  attempts: number
  correct: number
  uncertain: number
  incorrect: number
}

export type Session = {
  id: string
  // ISO date at local midnight, e.g. "2026-03-18"
  dateISO: string
  label: string
  drills: Record<PhonemeId, DrillStats>
}

export type Patient = {
  id: string
  name: string
  ageLabel: string
}

