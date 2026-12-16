import { Agent, type OpenAIProvider } from '@openai/agents'
import type { Review } from '../harness/validateReview'

export type { Review } from '../harness/validateReview'

export function createSafetyReviewer(model: Awaited<ReturnType<OpenAIProvider['getModel']>>, instructions: string) {
  // Reviewer намеренно не получает tools: он только анализирует текст и не должен иметь побочных эффектов.
  return new Agent({ name: 'Safety Reviewer', instructions, model, modelSettings: { reasoning: { effort: 'none' } } })
}

