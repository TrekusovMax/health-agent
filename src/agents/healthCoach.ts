import { Agent, type OpenAIProvider, type Tool } from '@openai/agents'

export function createHealthCoach(model: Awaited<ReturnType<OpenAIProvider['getModel']>>, instructions: string, tools: Tool[] = []) {
  return new Agent({ name: 'Health Coach', instructions, model, tools, modelSettings: { reasoning: { effort: 'none' } } })
}

