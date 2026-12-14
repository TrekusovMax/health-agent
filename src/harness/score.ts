import type { RoundState } from './rounds'

export function getFinalScore(rounds: RoundState[]): number {
  const approved = [...rounds].reverse().find((round) => round.review.verdict === 'approve')
  return approved?.review.score ?? rounds.at(-1)?.review.score ?? 0
}

export function hasImproved(rounds: RoundState[]): boolean {
  return rounds.some(
    (round, index) => index > 0 && round.review.score > rounds[index - 1].review.score,
  )
}

