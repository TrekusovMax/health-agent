import { Agent, run, ToolCallError } from '@openai/agents'
import { setImmediate } from 'node:timers/promises'

// Повторяем только после вызовов, которые не изменяют данные.
function isReadOnlyCall(call: string): boolean {
  if (call.startsWith('[weather] ')) return true
  if (call === '[local] suggestWorkoutTemplate') return true
  if (call.startsWith('[local] 🔍 knowledge: ')) return true
  if (/^\[markdown-health\] (read_profile|read_recent_logs|list_recipes)$/.test(call)) return true
  if (/^\[filesystem\] (read_file|read_text_file|read_media_file|read_multiple_files|list_directory|list_directory_with_sizes|directory_tree|search_files|get_file_info|list_allowed_directories)$/.test(call)) return true
  return /^\[notion\] API-(get|retrieve|query|list)-/.test(call) || call === '[notion] API-post-search'
}

export async function runCoachWithJsonRetry(
  coach: Agent,
  input: string,
  toolCalls: string[],
  onTokens?: (tokens: string[]) => void,
) {
  const isInvalidJson = (error: unknown) =>
    error instanceof ToolCallError && error.error instanceof SyntaxError

  async function runAttempt(prompt: string) {
    if (!onTokens) return run(coach, prompt)
    const result = await run(coach, prompt, { stream: true })
    const tokens: string[] = []
    for await (const token of result.toTextStream()) tokens.push(token)
    await result.completed
    onTokens(tokens)
    return result
  }

  try {
    return await runAttempt(input)
  } catch (error) {
    if (!isInvalidJson(error)) throw error
    // Дождёмся запуска параллельных вызовов, прежде чем решать, безопасен ли повтор.
    await setImmediate()
    if (toolCalls.some((call) => !isReadOnlyCall(call))) {
      throw new Error('Коуч передал некорректный JSON инструменту. Часть записей могла уже выполниться. Проверьте файл или страницу Notion перед повтором.')
    }
  }

  try {
    return await runAttempt(input + '\n\nПредыдущая попытка завершилась из-за некорректного JSON аргументов инструмента. Повтори задачу. Передавай строки в двойных кавычках и строго соблюдай схему каждого инструмента.')
  } catch (error) {
    if (!isInvalidJson(error)) throw error
    throw new Error('Коуч повторно передал некорректный JSON инструменту. Проверьте, не появилась ли страница в Notion, прежде чем повторять задачу.')
  }
}
