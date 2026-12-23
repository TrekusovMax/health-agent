// UNUSED: list_recipes is now provided by the markdown MCP server.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { tool } from '@openai/agents'
import { z } from 'zod'

export async function listFavoriteRecipes(): Promise<string> {
  return readFile(path.join(process.cwd(), 'data/recipes.md'), 'utf8')
}

export function createRecipesTool(onCall?: (name: string) => void) {
  return tool({
    name: 'listFavoriteRecipes',
    description: 'Прочитайте избранные рецепты пользователя из data/recipes.md.',
    parameters: z.object({}),
    execute: async () => {
      onCall?.('listFavoriteRecipes')
      return listFavoriteRecipes()
    },
  })
}
