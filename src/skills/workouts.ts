import { tool } from '@openai/agents'
import { z } from 'zod'

const templates = ['Лёгкая прогулка 30 минут + 8 минут мобильности и спокойное восстановление.', 'Силовая 25 минут: приседания к стулу, отжимания от опоры, тяга резинки, планка; 5 минут разминки.', 'Выносливость: 5 минут легко, затем 6 циклов по 1 минуте бодро и 2 минуты легко, завершить заминкой.', 'Восстановительный день: прогулка 20–30 минут, мягкая растяжка без боли и ранний сон.']
export async function suggestWorkoutTemplate(goal: string): Promise<string> { const lower = goal.toLowerCase(); return lower.includes('вынослив') ? templates[2] : lower.includes('сил') ? templates[1] : lower.includes('восстанов') ? templates[3] : templates[0] }
export function createWorkoutTool(onCall?: (name: string) => void) { return tool({ name: 'suggestWorkoutTemplate', description: 'Подберите один безопасный шаблон тренировки под цель пользователя. Вызывайте, когда в задаче есть движение или тренировка. goal — кратко сформулированная цель.', parameters: z.object({ goal: z.string().min(1).max(200) }), execute: async ({ goal }) => { onCall?.('suggestWorkoutTemplate'); return suggestWorkoutTemplate(goal) } }) }
