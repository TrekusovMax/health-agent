import type { UIMessage } from 'ai'
import type { HealthAgentEvent } from '../src/harness/agentEvents'
import type { Review } from '../src/harness/validateReview'
import type { PromptVersions } from '../src/harness/promptVersions'

export type ChatResult = {
  review: Review
  finalScore: number
  durationMs: number
  rounds: number
  promptVersions: PromptVersions
}

export type HealthChatMessage = UIMessage<never, {
  'agent-event': Exclude<HealthAgentEvent, { type: 'approved_plan' }>
  result: ChatResult
  failure: { message: string; issues: string[] }
}>
