import { Agent, type OpenAIProvider } from '@openai/agents'
import type { Review } from '../harness/validateReview'

export type { Review } from '../harness/validateReview'

export function createSafetyReviewer(model: Awaited<ReturnType<OpenAIProvider['getModel']>>, instructions: string) {
  return new Agent({ name: 'Safety Reviewer', instructions, model })
}

