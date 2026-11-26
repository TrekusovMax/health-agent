import { Agent, type OpenAIProvider } from '@openai/agents'

export function createHealthCoach(model: Awaited<ReturnType<OpenAIProvider['getModel']>>, instructions: string) {
  return new Agent({ name: 'Health Coach', instructions, model })
}

