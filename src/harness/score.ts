import type { RoundState } from './rounds'

export function getFinalScore(rounds: RoundState[]): number {
  const approved = [...rounds].reverse().find((round) => round.review.verdict === 'approve')
  return approved?.review.score ?? rounds.at(-1)?.review.score ?? 0
}

export function hasImproved(rounds: RoundState[]): boolean {
  return rounds.length > 1 && rounds[rounds.length - 1].review.score > rounds[rounds.length - 2].review.score
}
