import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Agent, OpenAIProvider, run, setOpenAIAPI, setTracingDisabled } from '@openai/agents'
import { createHealthCoach } from '../agents/healthCoach'
import { createSafetyReviewer } from '../agents/safetyReviewer'
import { createRoundHistory, recordRound, type RoundState } from './rounds'
import { getFinalScore, hasImproved } from './score'
import { loadPromptsWithVersions, DEFAULT_VERSIONS, type PromptVersions } from './promptVersions'
import { validateReviewWithRetry, type Review } from './validateReview'

const projectRoot = process.cwd()

export type HealthAgentResult = {
  plan: string | null
  review: Review
  rounds: RoundState[]
  finalScore: number
  improved: boolean
  promptVersions: PromptVersions
  durationMs: number
}

export async function runHealthAgent(task: string, versions?: PromptVersions, maxRounds = 3): Promise<HealthAgentResult> {
  const startedAt = Date.now()
  if (!task.trim()) throw new Error('Укажите задачу для агента.')
  if (!Number.isInteger(maxRounds) || maxRounds < 0)
    throw new Error('maxRounds должен быть целым числом не меньше 0.')
  const apiKey = process.env.DEEPSEEK_API_KEY
  if (!apiKey || apiKey === 'your_deepseek_api_key')
    throw new Error('Задайте DEEPSEEK_API_KEY в локальном .env.')
  const [profile, log, prompts] = await Promise.all([
    readFile(path.join(projectRoot, 'data/profile.md'), 'utf8'),
    readFile(path.join(projectRoot, 'data/log.md'), 'utf8'),
    loadPromptsWithVersions(versions || DEFAULT_VERSIONS),
  ])
  setTracingDisabled(true)
  setOpenAIAPI('chat_completions')
  const provider = new OpenAIProvider({
    apiKey,
    baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    useResponses: false,
  })
  const model = await provider.getModel(process.env.DEEPSEEK_MODEL || 'deepseek-flash')
  const coach: Agent = createHealthCoach(model, prompts.coach)
  const reviewer: Agent = createSafetyReviewer(model, prompts.reviewer)
  let history = createRoundHistory()
  for (let roundNumber = 1; roundNumber <= maxRounds + 1; roundNumber++) {
    const coached = await run(
      coach,
      'Задача: ' +
        task +
        '\n\nПрофиль:\n' +
        profile +
        '\n\nДневник:\n' +
        log +
        '\n\nЗамечания reviewer-а:\n' +
        (history.feedback || 'нет'),
    )
    const plan = coached.finalOutput
    if (typeof plan !== 'string' || !plan.trim()) throw new Error('Коуч не вернул текст плана.')
    const input =
      'Текущий раунд: ' +
      roundNumber +
      '\nМаксимальное число ревью: ' +
      (maxRounds + 1) +
      '\nЗадача: ' +
      task +
      '\nПрофиль:\n' +
      profile +
      '\nПлан:\n' +
      plan +
      '\nПредыдущие замечания reviewer-а:\n' +
      (history.feedback || 'нет')
    const review = await validateReviewWithRetry(
      input,
      async (reviewInput) => (await run(reviewer, reviewInput)).finalOutput,
    )
    const round: RoundState = { round: roundNumber, plan: plan.trim(), review }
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
      return buildResult(null, review, history.rounds, prompts.versions, startedAt)
    }
    if (review.verdict === 'approve') {
      await writeFile(
        path.join(projectRoot, 'data/output.md'),
        '# План\n\n' + plan.trim() + '\n',
        'utf8',
      )
      console.log('План сохранён в data/output.md (score: ' + review.score + '/10).')
      return buildResult(plan.trim(), review, history.rounds, prompts.versions, startedAt)
    }
  }
  throw new Error('План не одобрен после ' + maxRounds + ' раундов ревизии; output.md не изменён.')
}

function buildResult(
  plan: string | null,
  review: Review,
  rounds: RoundState[],
  promptVersions: PromptVersions,
  startedAt: number,
): HealthAgentResult {
  return {
    plan,
    review,
    rounds,
    finalScore: getFinalScore(rounds),
    improved: hasImproved(rounds),
    promptVersions,
    durationMs: Date.now() - startedAt,
  }
}

