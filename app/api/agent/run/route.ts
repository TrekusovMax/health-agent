import { NextResponse } from 'next/server'
import { runHealthAgent } from '../../../../src/harness/runHealthAgent'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json()
    if (!body || typeof body !== 'object' || !('task' in body) || typeof body.task !== 'string' || !body.task.trim())
      return NextResponse.json({ error: 'Введите задачу для агента.' }, { status: 400 })
    const result = await runHealthAgent(body.task.trim())
    return NextResponse.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('Ошибка запуска агента:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
