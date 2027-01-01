import { NextResponse } from 'next/server'
import { ReviewExhaustedError, runHealthAgent } from '../../../../src/harness/runHealthAgent'
import { AVAILABLE_VERSIONS, DEFAULT_VERSIONS, type PromptVersions } from '../../../../src/harness/promptVersions'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json()
    if (!body || typeof body !== 'object' || !('task' in body) || typeof body.task !== 'string' || !body.task.trim())
      return NextResponse.json({ error: 'Введите задачу для агента.' }, { status: 400 })
    const task = body.task.trim()
    if (!/\p{L}/u.test(task))
      return NextResponse.json({ error: 'Не удалось понять запрос. Напишите словами, с чем нужна помощь.' }, { status: 400 })

    const coachVersion = 'coachVersion' in body && typeof body.coachVersion === 'string' ? body.coachVersion : DEFAULT_VERSIONS.coach
    const reviewerVersion = 'reviewerVersion' in body && typeof body.reviewerVersion === 'string' ? body.reviewerVersion : DEFAULT_VERSIONS.reviewer

    if (!AVAILABLE_VERSIONS.coach.includes(coachVersion as any))
      return NextResponse.json({ error: `Версия coach "${coachVersion}" не найдена.` }, { status: 400 })
    if (!AVAILABLE_VERSIONS.reviewer.includes(reviewerVersion as any))
      return NextResponse.json({ error: `Версия reviewer "${reviewerVersion}" не найдена.` }, { status: 400 })

    const versions: PromptVersions = { coach: coachVersion as any, reviewer: reviewerVersion as any }
    const result = await runHealthAgent(task, 3, versions)
    return NextResponse.json(result)
  } catch (error) {
    if (error instanceof ReviewExhaustedError) {
      return NextResponse.json({ error: error.message, issues: error.issues }, { status: 422 })
    }
    const message = error instanceof Error ? error.message : String(error)
    console.error('Ошибка запуска агента:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
