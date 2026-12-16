import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { tool } from '@openai/agents'
import { z } from 'zod'

export async function savePlan(markdown: string): Promise<{ ok: true }> { await writeFile(path.join(process.cwd(), 'data/output.md'), '# План\n\n' + markdown.trim() + '\n', 'utf8'); return { ok: true } }

export function createSavePlanTool(onCall?: (name: string) => void) {
  return tool({
    name: 'savePlan',
    description: 'Запросите сохранение готового плана в data/output.md. Вызывайте только когда пользователь явно просит сохранить план. Инструмент регистрирует намерение, а harness записывает файл только после approve reviewer-а.',
    parameters: z.object({ markdown: z.string().min(1) }),
    execute: async ({ markdown }) => { onCall?.('savePlan'); return JSON.stringify({ ok: true, pendingApproval: true, characters: markdown.length }) },
  })
}
