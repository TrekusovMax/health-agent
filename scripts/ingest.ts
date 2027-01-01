import 'dotenv/config'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

type Chunk = {
  file: string
  heading: string
  content: string
  embedding: number[]
}

const root = process.cwd()
const knowledgeDir = path.join(root, 'knowledge')
const dryRun = process.argv.includes('--dry-run')
const apiKey =
  process.env.OPENAI_API_KEY ||
  process.env.RAG_EMBEDDING_API_KEY ||
  process.env.DEEPSEEK_API_KEY
const baseUrl = (
  process.env.OPENAI_BASE_URL ||
  process.env.RAG_EMBEDDING_BASE_URL ||
  process.env.DEEPSEEK_BASE_URL ||
  'https://api.openai.com/v1'
).replace(/\/$/, '')
const embeddingModel =
  process.env.EMBEDDING_MODEL ||
  process.env.OPENAI_EMBEDDING_MODEL ||
  'text-embedding-3-small'
const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '')
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!dryRun && (!apiKey || !supabaseUrl || !supabaseKey))
  throw new Error(
    'Для ingest задайте OPENAI_API_KEY (или RAG_EMBEDDING_API_KEY), SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY в .env.',
  )
const requiredSupabaseUrl = supabaseUrl!
const requiredSupabaseKey = supabaseKey!

function chunkSections(markdown: string, file: string) {
  const sections = markdown
    .split(/(?=^##\s)/m)
    .slice(1)
    .map((section) => section.trim())
    .filter(Boolean)
  return sections.map((content) => {
    const heading = content.match(/^##\s+(.+)$/m)?.[1]?.trim()
    if (!heading)
      throw new Error(
        `${file}: каждая секция должна начинаться с ## заголовка.`,
      )
    return { file, heading, content }
  })
}

async function embedding(input: string): Promise<number[]> {
  const response = await fetch(`${baseUrl}/embeddings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model: embeddingModel, input }),
  })
  if (!response.ok) {
    const details = await response.text()
    if (
      response.status === 429 &&
      /insufficient_quota|credit_balance_exhausted|no credits remaining/i.test(
        details,
      )
    ) {
      throw new Error(
        `Embedding API вернул 429: у аккаунта закончились API-кредиты. Пополните баланс или подключите провайдера embeddings с доступным API key и URL. Ответ API: ${details}`,
      )
    }
    throw new Error(
      `Embedding endpoint вернул ${response.status}: ${details}`,
    )
  }
  const body = (await response.json()) as {
    data?: Array<{ embedding?: number[] }>
  }
  if (!body.data?.[0]?.embedding?.length)
    throw new Error('Embedding endpoint не вернул вектор.')
  if (
    body.data[0].embedding.length !== 1536 ||
    !body.data[0].embedding.every(Number.isFinite)
  ) {
    throw new Error(
      'Для knowledge_chunks требуется корректный embedding размерности 1536.',
    )
  }
  return body.data[0].embedding
}

async function main() {
  const files = (await readdir(knowledgeDir))
    .filter((file) => file.endsWith('.md'))
    .sort()
  const chunks: Chunk[] = []
  let sectionCount = 0
  for (const file of files) {
    const sections = chunkSections(
      await readFile(path.join(knowledgeDir, file), 'utf8'),
      file,
    )
    for (const section of sections) {
      sectionCount++
      if (dryRun) continue
      console.log(`Embedding ${file} :: ${section.heading}`)
      chunks.push({
        ...section,
        embedding: await embedding(section.content),
      })
    }
  }
  if (dryRun) {
    if (!sectionCount)
      throw new Error('В knowledge/ нет секций ##. Загрузка остановлена.')
    console.log(
      `Найдено ${sectionCount} секций в ${files.length} файлах. Запись не выполнялась.`,
    )
    return
  }
  if (!chunks.length)
    throw new Error('В knowledge/ нет секций ##. Загрузка остановлена.')

  const headers = {
    'Content-Type': 'application/json',
    apikey: requiredSupabaseKey,
    Authorization: `Bearer ${requiredSupabaseKey}`,
  }
  const cleared = await fetch(
    `${requiredSupabaseUrl}/rest/v1/knowledge_chunks?id=not.is.null`,
    {
      method: 'DELETE',
      headers,
    },
  )
  if (!cleared.ok)
    throw new Error(
      `Не удалось очистить knowledge_chunks: ${cleared.status} ${await cleared.text()}`,
    )
  for (let i = 0; i < chunks.length; i += 50) {
    const batch = chunks.slice(i, i + 50)
    const inserted = await fetch(
      `${requiredSupabaseUrl}/rest/v1/knowledge_chunks`,
      {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify(batch),
      },
    )
    if (!inserted.ok)
      throw new Error(
        `Не удалось записать chunks: ${inserted.status} ${await inserted.text()}`,
      )
  }
  console.log(
    `Ingest complete: ${chunks.length} chunks from ${files.length} files.`,
  )
}

main().catch((error: unknown) => {
  console.error(
    'Ingest остановлен:',
    error instanceof Error ? error.message : String(error),
  )
  process.exitCode = 1
})

