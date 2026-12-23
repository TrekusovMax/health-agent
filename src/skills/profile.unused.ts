// UNUSED: read_profile is now provided by the markdown MCP server.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { tool } from '@openai/agents'
import { z } from 'zod'

export async function getProfile(): Promise<string> {
  return readFile(path.join(process.cwd(), 'data/profile.md'), 'utf8')
}

export function createProfileTool(onCall?: (name: string) => void) {
  return tool({
    name: 'getProfile',
    description: 'Прочитайте профиль пользователя из data/profile.md.',
    parameters: z.object({}),
    execute: async () => {
      onCall?.('getProfile')
      return getProfile()
    },
  })
}
