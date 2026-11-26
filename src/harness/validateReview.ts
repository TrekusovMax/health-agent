import { z } from 'zod'

export const ReviewSchema = z.object({
  verdict: z.enum(['approve', 'revise', 'needs_human_professional']),
  score: z.number().min(0).max(10),
  issues: z.array(z.string()),
})

export type Review = z.infer<typeof ReviewSchema>

function parseJson(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const text = value.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try { return JSON.parse(text) } catch { return null }
}

export function safeParseReview(value: unknown) {
  return ReviewSchema.safeParse(parseJson(value))
}

export async function validateReviewWithRetry(input: string, runReviewer: (input: string) => Promise<unknown>): Promise<Review> {
  let raw = await runReviewer(input)
  let parsed = safeParseReview(raw)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => issue.path.join('.') + ': ' + issue.message).join('; ')
    raw = await runReviewer(input + '\nПредыдущий ответ: ' + String(raw) + '\nОшибки формата: ' + issues + '\nИсправь ответ и верни только JSON по заданной схеме.')
    parsed = safeParseReview(raw)
  }
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => issue.path.join('.') + ': ' + issue.message).join('; ')
    throw new Error('Reviewer вернул невалидный JSON после одного повтора: ' + issues)
  }
  return parsed.data
}
