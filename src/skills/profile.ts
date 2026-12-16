import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { tool } from '@openai/agents'
import { z } from 'zod'

export async function getProfile(): Promise<string> { return readFile(path.join(process.cwd(), 'data/profile.md'), 'utf8') }
export function createProfileTool(onCall?: (name: string) => void) { return tool({ name: 'getProfile', description: 'Прочитайте персональный профиль пользователя. Вызывайте, когда задача требует учитывать цели, ограничения, предпочтения или привычки пользователя. Возвращает содержимое профиля; не выдумывайте данные, которых там нет.', parameters: z.object({}), execute: async () => { onCall?.('getProfile'); return getProfile() } }) }
