import { Agent, type MCPServer, type OpenAIProvider, type Tool } from '@openai/agents'

export function createHealthCoach(
  model: Awaited<ReturnType<OpenAIProvider['getModel']>>,
  instructions: string,
  tools: Tool[] = [],
  mcpServers: MCPServer[] = [],
) {
  return new Agent({ name: 'Health Coach', instructions, model, tools, mcpServers, modelSettings: { reasoning: { effort: 'none' } } })
}

