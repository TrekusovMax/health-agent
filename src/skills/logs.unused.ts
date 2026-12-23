// UNUSED: read_recent_logs and append_daily_log are now provided by the markdown MCP server.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { tool } from '@openai/agents'
import { z } from 'zod'

export async function getRecentLog(days: number): Promise<string> {
  const content = await readFile(path.join(process.cwd(), 'data/log.md'), 'utf8')
  const sections = content.split(/(?=^#{1,3}\s+(?:\d{4}-\d{2}-\d{2}|\d{1,2}\s+[А-Яа-яЁё]+))/m).filter(Boolean)
  return sections.slice(-days).join('\n\n') || content
}

export function createRecentLogTool(onCall?: (name: string) => void) {
  return tool({
    name: 'getRecentLog',
    description: 'Прочитайте последние записи дневника пользователя.',
    parameters: z.object({ days: z.number().int().min(1).max(30) }),
    execute: async ({ days }) => {
      onCall?.('getRecentLog')
      return getRecentLog(days)
    },
  })
}
