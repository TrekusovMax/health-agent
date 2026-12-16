import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { runHealthAgent } from '../src/harness/runHealthAgent'
const file = process.argv[2]
if (!file) throw new Error('Использование: npm run replay runs/run-XXX.json')
const oldRun = JSON.parse(await readFile(file, 'utf8'))
const current = await runHealthAgent(oldRun.task)
console.table([
  { metric: 'verdict', old: oldRun.verdict, new: current.review.verdict },
  { metric: 'score', old: oldRun.finalScore, new: current.finalScore },
  { metric: 'rounds', old: oldRun.rounds.length, new: current.rounds.length },
  { metric: 'toolCalls', old: oldRun.toolCalls.join(', '), new: current.toolCalls.join(', ') },
  {
    metric: 'promptVersions',
    old: JSON.stringify(oldRun.promptVersions),
    new: JSON.stringify(current.promptVersions),
  },
])

