import { readFile } from 'node:fs/promises'
import path from 'node:path'

export const ACTIVE_PROMPTS = { coach: 'v1', reviewer: 'v3' } as const

export type PromptRole = keyof typeof ACTIVE_PROMPTS
export type PromptVersions = Record<PromptRole, string>

export async function loadPrompt(role: PromptRole, version: string): Promise<string> {
  const fileName = role === 'coach' ? 'healthCoach' : 'safetyReviewer'
  return (
    await readFile(path.join(process.cwd(), 'prompts', fileName + '.' + version + '.md'), 'utf8')
  )
    .replace(/^\uFEFF/, '')
    .trim()
}

export async function loadActivePrompts() {
  const [coach, reviewer] = await Promise.all([
    loadPrompt('coach', ACTIVE_PROMPTS.coach),
    loadPrompt('reviewer', ACTIVE_PROMPTS.reviewer),
  ])
  return { coach, reviewer, versions: { ...ACTIVE_PROMPTS } satisfies PromptVersions }
}

