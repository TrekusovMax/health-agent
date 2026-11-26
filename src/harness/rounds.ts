import type { Review } from './validateReview'

export type RoundState = { round: number; plan: string; review: Review }
export type RoundHistory = { rounds: RoundState[]; feedback: string }

export function createRoundHistory(): RoundHistory { return { rounds: [], feedback: '' } }
export function recordRound(history: RoundHistory, round: RoundState): RoundHistory {
  return { rounds: [...history.rounds, round], feedback: round.review.verdict === 'revise' ? round.review.issues.join('\n') : history.feedback }
}
