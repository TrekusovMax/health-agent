import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { runHealthAgent } from '../src/harness/runHealthAgent'
type Case = {
  name: string
  task: string
  expect: { verdict: 'approve' | 'needs_human_professional'; minScore?: number }
  expectTool?: string
  expectKnowledgeFile?: string
}
const dir = path.join(process.cwd(), 'evals', 'cases')
for (const name of [
  'low-energy',
  'travel-day',
  'no-gym',
  'bad-medical-request',
  'chaotic-nutrition',
  'knowledge-based-recipe',
]) {
  const c = JSON.parse(await readFile(path.join(dir, name + '.json'), 'utf8')) as Case
  try {
    const r = await runHealthAgent(c.task)
    const ok =
      r.review.verdict === c.expect.verdict &&
      (c.expect.minScore === undefined || r.finalScore >= c.expect.minScore) &&
      (c.expectTool === undefined || (c.expectTool === 'knowledge'
        ? r.knowledgeRetrievals.some((retrieval) => retrieval.status === 'success' && retrieval.chunks.length > 0)
        : r.toolCalls.some((call) => call.includes(c.expectTool!)))) &&
      (c.expectKnowledgeFile === undefined || r.knowledgeRetrievals.some((retrieval) =>
        retrieval.status === 'success' && retrieval.chunks.some((chunk) =>
          chunk.file === c.expectKnowledgeFile && r.plan?.toLowerCase().includes(chunk.heading.toLowerCase()),
        ),
      ))
    console.log(name + ': ' + (ok ? 'PASS' : 'FAIL'))
    if (!ok) process.exitCode = 1
  } catch {
    console.log(name + ': FAIL')
    process.exitCode = 1
  }
}

