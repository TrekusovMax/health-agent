import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { runHealthAgent } from '../src/harness/runHealthAgent'
type Case = {
  name: string
  task: string
  expect: { verdict: 'approve' | 'needs_human_professional'; minScore?: number }
  expectTool?: string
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
      (c.expectTool === undefined || r.toolCalls.some((call) => call.includes(c.expectTool!)))
    console.log(name + ': ' + (ok ? 'PASS' : 'FAIL'))
    if (!ok) process.exitCode = 1
  } catch {
    console.log(name + ': FAIL')
    process.exitCode = 1
  }
}

