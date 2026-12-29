import path from 'node:path'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import {
  Agent,
  OpenAIProvider,
  run,
  setOpenAIAPI,
  setTracingDisabled,
} from '@openai/agents'
import { createHealthCoach } from '../agents/healthCoach'
import { createSafetyReviewer } from '../agents/safetyReviewer'
import { createRoundHistory, recordRound, type RoundState } from './rounds'
import { getFinalScore, hasImproved } from './score'
import {
  loadPromptsWithVersions,
  DEFAULT_VERSIONS,
  type PromptVersions,
} from './promptVersions'
import { validateReviewWithRetry, type Review } from './validateReview'
import { createShoppingTool } from '../skills/shopping'
import { createWorkoutTool } from '../skills/workouts'
import { traceRun } from './traceRun'
import { closeMcpServers, connectMcpServers } from '../mcp/connectServers'
import { runCoachWithJsonRetry } from './runCoachWithJsonRetry'
import { createKnowledgeTool } from '../rag/retriever'

const projectRoot = process.cwd()

export type HealthAgentResult = {
  plan: string | null
  review: Review
  rounds: RoundState[]
  finalScore: number
  improved: boolean
  promptVersions: PromptVersions
  durationMs: number
  toolCalls: string[]
}

export async function runHealthAgent(
  task: string,
  maxRoundsOrVersions: number | PromptVersions = 3,
  requestedVersions?: PromptVersions,
): Promise<HealthAgentResult> {
  const startedAt = Date.now()
  if (!task.trim()) throw new Error('Укажите задачу для агента.')
  const maxRounds =
    typeof maxRoundsOrVersions === 'number' ? maxRoundsOrVersions : 3
  const versions =
    typeof maxRoundsOrVersions === 'number'
      ? (requestedVersions ?? DEFAULT_VERSIONS)
      : maxRoundsOrVersions
  if (!Number.isInteger(maxRounds) || maxRounds < 0)
    throw new Error('maxRounds должен быть целым числом не меньше 0.')
  const apiKey = process.env.DEEPSEEK_API_KEY
  if (!apiKey || apiKey === 'your_deepseek_api_key')
    throw new Error('Задайте DEEPSEEK_API_KEY в локальном .env.')
  const prompts = await loadPromptsWithVersions(versions)
  const toolCalls: string[] = []
  const onToolCall = (name: string) => toolCalls.push('[local] ' + name)
  const coachTools = [
    createShoppingTool(onToolCall),
    createWorkoutTool(onToolCall),
    createKnowledgeTool(onToolCall),
  ]
  setTracingDisabled(true)
  setOpenAIAPI('chat_completions')
  const provider = new OpenAIProvider({
    apiKey,
    baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    useResponses: false,
  })
  const configuredModel = process.env.DEEPSEEK_MODEL || 'deepseek-chat'
  // deepseek-flash работает в thinking-режиме и требует reasoning_content между ходами.
  // Текущий chat-completions адаптер SDK не сохраняет его при tool calling, поэтому используем non-thinking deepseek-chat.
  const modelName =
    configuredModel === 'deepseek-flash'
      ? 'deepseek-chat'
      : configuredModel
  const model = await provider.getModel(modelName)
  const approvalFile = path.join(
    projectRoot,
    'runs',
    '.mcp-plan-approval-' + randomUUID(),
  )
  const mcpServers = await connectMcpServers(approvalFile, (name) => toolCalls.push(name))
  try {
    const coach: Agent = createHealthCoach(
      model,
      prompts.coach,
      coachTools,
      mcpServers,
    )
    const reviewer: Agent = createSafetyReviewer(model, prompts.reviewer)
    let history = createRoundHistory()
    for (
      let roundNumber = 1;
      roundNumber <= maxRounds + 1;
      roundNumber++
    ) {
      const coached = await runCoachWithJsonRetry(
        coach,
        'Сегодня: ' + new Date().toLocaleDateString('sv-SE') + '\nЗадача: ' +
          task +
          '\n\nЗамечания reviewer-а:\n' +
          (history.feedback || 'нет'),
        toolCalls,
      )
      const plan = coached.finalOutput
      if (typeof plan !== 'string' || !plan.trim())
        throw new Error('Коуч не вернул текст плана.')
      // Reviewer получает только текст плана и не имеет доступа к tools или пользовательским данным.
      const input = plan
      const review = await validateReviewWithRetry(
        input,
        async (reviewInput) =>
          (await run(reviewer, reviewInput)).finalOutput,
      )
      const round: RoundState = {
        round: roundNumber,
        plan: plan.trim(),
        review,
      }
      history = recordRound(history, round)
      console.log(
        'Раунд ' +
          roundNumber +
          ': verdict=' +
          review.verdict +
          ', score=' +
          review.score +
          ', issues=' +
          JSON.stringify(review.issues),
      )
      if (review.verdict === 'needs_human_professional') {
        console.log('Запрос требует специалиста; план не сохранён.')
        return finalize(
          task,
          modelName,
          null,
          review,
          history.rounds,
          prompts.versions,
          startedAt,
          toolCalls,
        )
      }
      if (review.verdict === 'approve') {
        // Разрешение существует только на время вызова MCP после одобрения reviewer-а.
        const markdownServer = mcpServers.find((server) => server.name === 'markdown-health')
        if (markdownServer) {
          await mkdir(path.dirname(approvalFile), { recursive: true })
          await writeFile(approvalFile, 'approved', 'utf8')
          const saveResult = await markdownServer.callTool('save_health_plan', {
            markdown: plan.trim(),
          })
          if (!saveResult.some((item) => item.type === 'text' && item.text.includes('сохранён'))) {
            throw new Error('MCP-сервер не подтвердил сохранение одобренного плана.')
          }
          await unlink(approvalFile)
          console.log('План сохранён в data/output.md (score: ' + review.score + '/10).')
        }
        return finalize(
          task,
          modelName,
          plan.trim(),
          review,
          history.rounds,
          prompts.versions,
          startedAt,
          toolCalls,
        )
      }
    }
    throw new Error(
      'План не одобрен после ' +
        maxRounds +
        ' раундов ревизии; output.md не изменён.',
    )
  } finally {
    await unlink(approvalFile).catch(() => undefined)
    await closeMcpServers(mcpServers)
  }
}

async function finalize(
  task: string,
  model: string,
  plan: string | null,
  review: Review,
  rounds: RoundState[],
  promptVersions: PromptVersions,
  startedAt: number,
  toolCalls: string[],
): Promise<HealthAgentResult> {
  const result = buildResult(
    plan,
    review,
    rounds,
    promptVersions,
    startedAt,
    toolCalls,
  )
  await traceRun({
    task,
    promptVersions,
    model,
    rounds,
    toolCalls,
    finalScore: result.finalScore,
    verdict: review.verdict,
    durationMs: result.durationMs,
  })
  return result
}

function buildResult(
  plan: string | null,
  review: Review,
  rounds: RoundState[],
  promptVersions: PromptVersions,
  startedAt: number,
  toolCalls: string[],
): HealthAgentResult {
  return {
    plan,
    review,
    rounds,
    finalScore: getFinalScore(rounds),
    improved: hasImproved(rounds),
    promptVersions,
    durationMs: Date.now() - startedAt,
    toolCalls,
  }
}

