import { NextResponse } from 'next/server'
import { z } from 'zod'
import { exportPlanToNotion, NotionExportError } from '../../../../src/notion/exportPlan'

export const runtime = 'nodejs'

const requestSchema = z.object({ plan: z.string().trim().min(1).max(30000) })

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const parsed = requestSchema.safeParse(body)
  if (!parsed.success)
    return NextResponse.json({ error: 'Укажите план длиной до 30 000 символов.' }, { status: 400 })

  try {
    return NextResponse.json(await exportPlanToNotion(parsed.data.plan))
  } catch (error) {
    if (error instanceof NotionExportError)
      return NextResponse.json({ error: error.message }, { status: error.status })
    return NextResponse.json({ error: 'Не удалось отправить план в Notion.' }, { status: 500 })
  }
}
