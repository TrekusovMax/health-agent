import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { tool } from '@openai/agents'
import { z } from 'zod'

export async function generateShoppingList(planMarkdown: string): Promise<{ ok: true }> {
  const lines = planMarkdown.split(/\r?\n/).filter((line) => /овсян|греч|рис|куриц|рыб|яйц|творог|йогурт|банан|яблок|овощ|картоф|чечев|хлеб|орех|ягод/i.test(line))
  await writeFile(path.join(process.cwd(), 'data/shopping.md'), '# Список покупок\n\n' + (lines.length ? lines.map((line) => '- ' + line.replace(/^[-*#\s]+/, '')).join('\n') : '- Проверьте продукты в плане вручную.') + '\n', 'utf8')
  return { ok: true }
}
export function createShoppingTool(onCall?: (name: string) => void) { return tool({ name: 'generateShoppingList', description: 'Сформируйте список покупок по готовому плану питания. Вызывайте после составления плана, если пользователь просит список покупок. Инструмент извлекает строки с продуктами и сохраняет результат в data/shopping.md.', parameters: z.object({ planMarkdown: z.string().min(1) }), execute: async ({ planMarkdown }) => { onCall?.('generateShoppingList'); return JSON.stringify(await generateShoppingList(planMarkdown)) } }) }
