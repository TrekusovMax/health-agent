import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { PromptVersions } from './promptVersions'
import type { Review } from './validateReview'
import type { RoundState } from './rounds'
import type { KnowledgeRetrieval } from '../rag/retriever'
export type TraceRunInput = {
  task: string
  promptVersions: PromptVersions
  model: string
  rounds: RoundState[]
  toolCalls: string[]
  knowledgeRetrievals: KnowledgeRetrieval[]
  finalScore: number
  verdict: Review['verdict']
  durationMs: number
}
export type TraceRun = Omit<TraceRunInput, 'rounds'> & {
  runId: string
  createdAt: string
  rounds: Array<{ round: number; planExcerpt: string; review: Review }>
}
export async function traceRun(input: TraceRunInput): Promise<string | null> {
  const createdAt = new Date().toISOString()
  const runId = 'run-' + createdAt.replace(/[-:.TZ]/g, '').slice(0, 14)
  const trace: TraceRun = {
    ...input,
    runId,
    createdAt,
    rounds: input.rounds.map(({ round, plan, review }) => ({
      round,
      planExcerpt: plan.slice(0, 500),
      review,
    })),
  }
  const filePath = path.join(process.cwd(), 'runs', runId + '.json')
  try {
    await mkdir(path.dirname(filePath), { recursive: true })
    await writeFile(filePath, JSON.stringify(trace, null, 2) + '\n', 'utf8')
    return filePath
  } catch (error) {
    console.error(
      'Не удалось записать trace:',
      error instanceof Error ? error.message : String(error),
    )
    return null
  }
}

