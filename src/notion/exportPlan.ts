import path from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { z } from 'zod'
import { getMcpServerConfigs } from '../mcp/servers.config'

export class NotionExportError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message)
  }
}

const searchSchema = z.object({
  results: z.array(z.object({
    object: z.string(),
    id: z.string(),
    properties: z.record(z.unknown()).optional(),
  }).passthrough()),
  has_more: z.boolean().optional(),
  next_cursor: z.string().nullable().optional(),
})

function getPageTitle(properties?: Record<string, unknown>): string {
  for (const value of Object.values(properties ?? {})) {
    const title = z.object({
      type: z.literal('title'),
      title: z.array(z.object({
        plain_text: z.string().optional(),
        text: z.object({ content: z.string() }).optional(),
      })),
    }).safeParse(value)
    if (title.success)
      return title.data.title.map((part) => part.plain_text ?? part.text?.content ?? '').join('')
  }
  return ''
}

function richText(text: string) {
  const pieces = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean)
  return pieces.flatMap((piece) => {
    const bold = piece.startsWith('**') && piece.endsWith('**')
    const content = bold ? piece.slice(2, -2) : piece
    const characters = Array.from(content)
    const parts = []
    for (let index = 0; index < characters.length; index += 900) {
      parts.push({
        type: 'text',
        text: { content: characters.slice(index, index + 900).join('') },
        ...(bold ? { annotations: { bold: true } } : {}),
      })
    }
    return parts
  })
}

function planBlocks(plan: string) {
  const lines = plan.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  // Notion принимает до 100 дочерних блоков за один запрос.
  if (lines.length > 100)
    return [{ object: 'block', type: 'paragraph', paragraph: { rich_text: richText(plan) } }]
  return lines.map((line) => {
    const heading = line.match(/^(#{1,3})\s+(.+)$/)
    const bullet = line.match(/^[-*]\s+(.+)$/)
    const numbered = line.match(/^\d+[.)]\s+(.+)$/)
    const type = heading ? 'heading_' + heading[1].length
      : bullet ? 'bulleted_list_item'
      : numbered ? 'numbered_list_item'
      : 'paragraph'
    const content = heading?.[2] ?? bullet?.[1] ?? numbered?.[1] ?? line
    return { object: 'block', type, [type]: { rich_text: richText(content) } }
  })
}

function readToolJson(result: Awaited<ReturnType<Client['callTool']>>): unknown {
  const parsed = z.object({
    isError: z.boolean().optional(),
    content: z.array(z.object({ type: z.string(), text: z.string().optional() }).passthrough()).optional(),
  }).safeParse(result)
  if (!parsed.success || parsed.data.isError)
    throw new NotionExportError('Notion отклонил запрос. Проверьте токен и доступ к Wellness.', 502)
  const text = parsed.data.content?.find((item) => item.type === 'text')?.text
  if (!text)
    throw new NotionExportError('Notion вернул пустой ответ.', 502)
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new NotionExportError('Не удалось прочитать ответ Notion.', 502)
  }
  if (data && typeof data === 'object' && (
    ('object' in data && data.object === 'error') ||
    ('status' in data && data.status === 'error')
  ))
    throw new NotionExportError('Notion отклонил запрос. Проверьте токен и права интеграции.', 502)
  return data
}

export async function exportPlanToNotion(plan: string): Promise<{ url: string }> {
  const config = getMcpServerConfigs('').find((server) => server.name === 'notion' && server.enabled)
  if (!config)
    throw new NotionExportError('Добавьте NOTION_TOKEN в .env и перезапустите приложение.', 503)

  const client = new Client({ name: 'wellness-notion-export', version: '1.0.0' })
  let creating = false
  try {
    await client.connect(new StdioClientTransport({
      command: config.command,
      args: config.args,
      cwd: process.cwd(),
      env: { npm_config_cache: path.join(process.cwd(), '.npm-cache'), ...config.env },
    }))
    const matches: string[] = []
    let cursor: string | undefined
    do {
      const response = await client.callTool({
        name: 'API-post-search',
        arguments: {
          query: 'Wellness',
          filter: { property: 'object', value: 'page' },
          page_size: 100,
          ...(cursor ? { start_cursor: cursor } : {}),
        },
      })
      const page = searchSchema.safeParse(readToolJson(response))
      if (!page.success) throw new NotionExportError('Не удалось прочитать результаты поиска Notion.', 502)
      for (const item of page.data.results) {
        if (item.object === 'page' && getPageTitle(item.properties).trim().toLowerCase() === 'wellness')
          matches.push(item.id)
      }
      cursor = page.data.has_more ? (page.data.next_cursor ?? undefined) : undefined
    } while (cursor)
    if (!matches.length)
      throw new NotionExportError('Страница Wellness не найдена. Создайте её в Notion и подключите интеграцию.', 404)
    if (matches.length > 1)
      throw new NotionExportError('Найдено несколько страниц Wellness. Оставьте доступ интеграции только к нужной странице.', 409)

    const title = plan.match(/^\s*#{1,3}\s+(.+)$/m)?.[1].trim() || 'План Wellness'
    creating = true
    const response = await client.callTool({
      name: 'API-post-page',
      arguments: {
        parent: { page_id: matches[0] },
        properties: { title: { type: 'title', title: [{ type: 'text', text: { content: title.slice(0, 200) } }] } },
        children: planBlocks(plan),
      },
    })
    const page = z.object({ url: z.string().url() }).safeParse(readToolJson(response))
    if (!page.success || !page.data.url.startsWith('https://'))
      throw new NotionExportError('Notion не подтвердил создание страницы. Проверьте Wellness перед повтором.', 502)
    return { url: page.data.url }
  } catch (error) {
    if (error instanceof NotionExportError) {
      if (creating)
        throw new NotionExportError(error.message + ' Проверьте Wellness перед повтором.', error.status)
      throw error
    }
    throw new NotionExportError(
      creating
        ? 'Ответ Notion не получен. Проверьте Wellness перед повтором, чтобы не создать дубликат.'
        : 'Не удалось подключиться к Notion. Проверьте токен и доступность MCP-сервера.',
      502,
    )
  } finally {
    await client.close().catch(() => undefined)
  }
}
