// UNUSED: save_health_plan is now provided by the markdown MCP server.
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { tool } from '@openai/agents'
import { z } from 'zod'

export async function savePlan(markdown: string): Promise<{ ok: true }> {
  await writeFile(path.join(process.cwd(), 'data/output.md'), '# План\n\n' + markdown.trim() + '\n', 'utf8')
  return { ok: true }
}

export function createSavePlanTool(onCall?: (name: string) => void) {
  return tool({
    name: 'savePlan',
    description: 'Запросите сохранение готового плана после явной просьбы пользователя.',
    parameters: z.object({ markdown: z.string().min(1) }),
    execute: async ({ markdown }) => {
      onCall?.('savePlan')
      return JSON.stringify({ ok: true, pendingApproval: true, characters: markdown.length })
    },
  })
}
