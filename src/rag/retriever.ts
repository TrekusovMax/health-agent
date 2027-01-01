import { tool } from '@openai/agents'
import { z } from 'zod'

export type KnowledgeChunk = {
  file: string
  heading: string
  content: string
  similarity: number
}

export type KnowledgeRetrieval = {
  query: string
  status: 'success' | 'unavailable'
  chunks: Array<Pick<KnowledgeChunk, 'file' | 'heading' | 'similarity'>>
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`Задайте ${name} в .env для RAG.`)
  return value
}

async function embed(input: string): Promise<number[]> {
  const apiKey = process.env.OPENAI_API_KEY || process.env.RAG_EMBEDDING_API_KEY || process.env.DEEPSEEK_API_KEY
  if (!apiKey) throw new Error('Задайте OPENAI_API_KEY или RAG_EMBEDDING_API_KEY в .env для embeddings.')
  const baseUrl = (process.env.OPENAI_BASE_URL || process.env.RAG_EMBEDDING_BASE_URL || process.env.DEEPSEEK_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')
  const model = process.env.EMBEDDING_MODEL || process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small'
  const response = await fetch(`${baseUrl}/embeddings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, input }),
  })
  if (!response.ok) throw new Error(`Embedding endpoint вернул ${response.status}: ${await response.text()}`)
  const body = (await response.json()) as { data?: Array<{ embedding?: number[] }> }
  const vector = body.data?.[0]?.embedding
  if (!vector?.length) throw new Error('Embedding endpoint не вернул вектор.')
  if (vector.length !== 1536 || !vector.every(Number.isFinite)) {
    throw new Error('Для knowledge_chunks требуется корректный embedding размерности 1536.')
  }
  return vector
}

export async function searchKnowledge(query: string, topK = 5): Promise<KnowledgeChunk[]> {
  const vector = await embed(query)
  const url = requiredEnv('SUPABASE_URL').replace(/\/$/, '')
  const key = requiredEnv('SUPABASE_SERVICE_ROLE_KEY')
  const response = await fetch(`${url}/rest/v1/rpc/match_knowledge_chunks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
    body: JSON.stringify({ query_embedding: vector, match_count: Math.max(1, Math.min(20, Math.trunc(topK))) }),
  })
  if (!response.ok) throw new Error(`Supabase retrieval вернул ${response.status}: ${await response.text()}`)
  return (await response.json()) as KnowledgeChunk[]
}

export function createKnowledgeTool(
  onCall?: (name: string) => void,
  onRetrieval?: (retrieval: KnowledgeRetrieval) => void,
  onSearchStart?: (query: string) => void,
) {
  return tool({
    name: 'searchKnowledge',
    description: 'Ищи в базе знаний рецепты, правила питания, шаблоны тренировок, правила восстановления и предпочтения. Для рецептов и рекомендаций сначала выполни поиск и опирайся на найденные секции.',
    parameters: z.object({ query: z.string().min(1).max(500), topK: z.number().int().min(1).max(10).optional() }),
    execute: async ({ query, topK }) => {
      onSearchStart?.(query)
      try {
        const chunks = await searchKnowledge(query, topK ?? 5)
        onRetrieval?.({
          query,
          status: 'success',
          chunks: chunks.map(({ file, heading, similarity }) => ({ file, heading, similarity })),
        })
        onCall?.(`🔍 knowledge: ${query} → ${chunks.length} chunks`)
        return JSON.stringify(chunks)
      } catch (error) {
        onRetrieval?.({ query, status: 'unavailable', chunks: [] })
        onCall?.(`🔍 knowledge: ${query} → 0 chunks (база недоступна)`)
        return `База знаний временно недоступна: ${error instanceof Error ? error.message : String(error)}`
      }
    },
  })
}
