import { readFile } from 'node:fs/promises'
import path from 'node:path'

export const ACTIVE_PROMPTS = { coach: 'v6', reviewer: 'v4' } as const

export const AVAILABLE_VERSIONS = {
  coach: ['v1', 'v2', 'v3', 'v4', 'v5', 'v6'],
  reviewer: ['v1', 'v2', 'v3', 'v4'],
} as const

export const DEFAULT_VERSIONS: PromptVersions = ACTIVE_PROMPTS

export type PromptRole = keyof typeof AVAILABLE_VERSIONS
export type PromptVersion = (typeof AVAILABLE_VERSIONS)[PromptRole][number]
export type PromptVersions = Record<PromptRole, PromptVersion>

export async function loadPrompt(
  role: PromptRole,
  version: PromptVersion,
): Promise<string> {
  const fileName = role === 'coach' ? 'healthCoach' : 'safetyReviewer'
  return (
    await readFile(
      path.join(
        process.cwd(),
        'prompts',
        fileName + '.' + version + '.md',
      ),
      'utf8',
    )
  )
    .replace(/^\uFEFF/, '')
    .trim()
}

export async function loadPromptsWithVersions(versions: PromptVersions) {
  const [coach, reviewer] = await Promise.all([
    loadPrompt('coach', versions.coach),
    loadPrompt('reviewer', versions.reviewer),
  ])
  return { coach, reviewer, versions }
}

export async function loadActivePrompts() {
  return loadPromptsWithVersions(DEFAULT_VERSIONS)
}

