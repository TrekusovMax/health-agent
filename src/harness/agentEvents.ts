import type { Review } from './validateReview'

export type AgentStage =
  | 'reading_profile'
  | 'searching_knowledge'
  | 'generating_plan'
  | 'reviewing_safety'
  | 'revising'
  | 'final_plan'

export type HealthAgentEvent =
  | { type: 'stage'; stage: AgentStage; state: 'running' | 'done'; round: number; query?: string; review?: Review }
  | { type: 'tool'; source: 'mcp' | 'local' | 'rag'; name: string; round: number; query?: string }
  | { type: 'approved_plan'; plan: string; tokens: string[] }

export type HealthAgentEventListener = (event: HealthAgentEvent) => void
