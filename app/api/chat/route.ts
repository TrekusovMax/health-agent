import { createUIMessageStream, createUIMessageStreamResponse } from 'ai'
import { z } from 'zod'
import type { HealthChatMessage } from '@/lib/healthChat'
import { ReviewExhaustedError, runHealthAgent } from '@/src/harness/runHealthAgent'

export const runtime = 'nodejs'
export const maxDuration = 300

const RequestSchema = z.object({
  message: z.object({
    role: z.literal('user'),
    parts: z.array(z.object({ type: z.string(), text: z.string().optional() }).passthrough()),
  }),
})

// Возвращаем границы токенов провайдера только для текста, прошедшего ревью.
function approvedDeltas(plan: string, tokens: string[]): string[] {
  const fullText = tokens.join('')
  const start = fullText.lastIndexOf(plan)
  if (start < 0) return plan.match(/\S+\s*|\s+/gu) ?? [plan]
  const end = start + plan.length
  let offset = 0
  return tokens.flatMap((token) => {
    const from = Math.max(0, start - offset)
    const to = Math.min(token.length, end - offset)
    offset += token.length
    return to > from ? [token.slice(from, to)] : []
  })
}

export async function POST(request: Request) {
  const parsed = RequestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: 'Некорректное сообщение.' }, { status: 400 })
  const task = parsed.data.message.parts
    .filter((part) => part.type === 'text')
    .map((part) => part.text ?? '')
    .join('')
    .trim()
  if (!task || !/\p{L}/u.test(task)) {
    return Response.json({ error: 'Введите задачу словами.' }, { status: 400 })
  }

  const stream = createUIMessageStream<HealthChatMessage>({
    async execute({ writer }) {
      writer.write({ type: 'start' })
      let approved: { plan: string; tokens: string[] } | undefined
      try {
        const result = await runHealthAgent(task, 3, undefined, (event) => {
          if (event.type === 'approved_plan') {
            approved = event
          } else {
            writer.write({ type: 'data-agent-event', data: event })
          }
        })
        if (result.plan && approved) {
          const deltas = approvedDeltas(result.plan, approved.tokens)
          writer.write({ type: 'text-start', id: 'plan' })
          // Небольшая задержка позволяет отрисовать одобренные токены постепенно.
          const interval = Math.min(10, 1500 / Math.max(1, deltas.length))
          for (const delta of deltas) {
            if (request.signal.aborted) return
            writer.write({ type: 'text-delta', id: 'plan', delta })
            await new Promise((resolve) => setTimeout(resolve, interval))
          }
          writer.write({ type: 'text-end', id: 'plan' })
        }
        writer.write({
          type: 'data-result',
          data: {
            review: result.review,
            finalScore: result.finalScore,
            durationMs: result.durationMs,
            rounds: result.rounds.length,
            promptVersions: result.promptVersions,
          },
        })
      } catch (error) {
        writer.write({
          type: 'data-failure',
          data: {
            message: error instanceof Error ? error.message : String(error),
            issues: error instanceof ReviewExhaustedError ? error.issues : [],
          },
        })
      }
    },
  })
  return createUIMessageStreamResponse({ stream })
}
