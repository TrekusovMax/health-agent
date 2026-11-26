import 'dotenv/config'
import { runHealthAgent } from './src/harness/runHealthAgent.js'

const task = process.argv.slice(2).join(' ').trim()
if (!task) throw new Error('Укажите задачу: npx tsx index.ts "составь план на завтра"')
runHealthAgent(task).catch((error) => {
  console.error('Ошибка: ' + (error instanceof Error ? error.message : String(error)))
  process.exitCode = 1
})
