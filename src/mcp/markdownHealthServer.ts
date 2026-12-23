import { appendFile, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

const projectRoot = process.cwd()
const profilePath = path.join(projectRoot, 'data/profile.md')
const logPath = path.join(projectRoot, 'data/log.md')
const recipesPath = path.join(projectRoot, 'data/recipes.md')
const planPath = path.join(projectRoot, 'data/output.md')

export function createMarkdownHealthServer() {
  const server = new McpServer(
    { name: 'markdown-health', version: '1.0.0' },
    {
      instructions:
        'Работайте с локальными markdown-данными wellness-приложения.',
    },
  )

  server.registerTool(
    'read_profile',
    {
      description: 'Прочитайте профиль пользователя из data/profile.md.',
      inputSchema: {},
    },
    async () => textResult(await readFile(profilePath, 'utf8')),
  )
  server.registerTool(
    'read_recent_logs',
    {
      description:
        'Прочитайте последние записи дневника. days — число записей от 1 до 30.',
      inputSchema: { days: z.number().int().min(1).max(30) },
    },
    async ({ days }) => textResult(await readRecentLogs(days)),
  )
  server.registerTool(
    'append_daily_log',
    {
      description:
        'Добавьте дневную запись в data/log.md, когда пользователь просит записать сведения в дневник.',
      inputSchema: { entry: z.string().trim().min(1) },
    },
    async ({ entry }) => {
      const date = new Date().toISOString().slice(0, 10)
      await appendFile(
        logPath,
        '\n\n## ' + date + '\n' + entry.trim() + '\n',
        'utf8',
      )
      return textResult('Запись добавлена в дневник за ' + date + '.')
    },
  )
  server.registerTool(
    'save_health_plan',
    {
      description:
        'Сохраните одобренный harness план в data/output.md. Вызов до разрешения safety-reviewer не сохраняет файл.',
      inputSchema: { markdown: z.string().trim().min(1) },
    },
    async ({ markdown }) => {
      const approvalFile = process.env.HEALTH_MCP_PLAN_APPROVAL_FILE
      if (!approvalFile || !(await fileExists(approvalFile))) {
        return textResult(
          'План подготовлен, но harness сохранит его только после одобрения safety-reviewer.',
        )
      }
      await writeFile(
        planPath,
        '# План\n\n' + markdown.trim() + '\n',
        'utf8',
      )
      return textResult('Одобренный план сохранён в data/output.md.')
    },
  )
  server.registerTool(
    'list_recipes',
    {
      description:
        'Прочитайте избранные рецепты пользователя из data/recipes.md.',
      inputSchema: {},
    },
    async () => textResult(await readFile(recipesPath, 'utf8')),
  )

  server.registerResource(
    'profile',
    'profile://me',
    { mimeType: 'text/markdown', description: 'Профиль пользователя' },
    async (uri) =>
      resourceResult(uri.href, await readFile(profilePath, 'utf8')),
  )
  server.registerResource(
    'recent-logs',
    'logs://recent',
    {
      mimeType: 'text/markdown',
      description: 'Последние записи дневника',
    },
    async (uri) => resourceResult(uri.href, await readRecentLogs(14)),
  )
  server.registerResource(
    'all-recipes',
    'recipes://all',
    { mimeType: 'text/markdown', description: 'Избранные рецепты' },
    async (uri) =>
      resourceResult(uri.href, await readFile(recipesPath, 'utf8')),
  )
  server.registerResource(
    'latest-plan',
    'plans://latest',
    {
      mimeType: 'text/markdown',
      description: 'Последний сохранённый план',
    },
    async (uri) =>
      resourceResult(uri.href, await readFile(planPath, 'utf8')),
  )

  return server
}

async function readRecentLogs(days: number): Promise<string> {
  const content = await readFile(logPath, 'utf8')
  const sections = content
    .split(/(?=^#{1,3}\s+(?:\d{4}-\d{2}-\d{2}|\d{1,2}\s+[А-Яа-яЁё]+))/m)
    .filter(Boolean)
  return sections.slice(-days).join('\n\n') || content
}

function textResult(text: string) {
  return { content: [{ type: 'text' as const, text }] }
}

function resourceResult(uri: string, text: string) {
  return { contents: [{ uri, mimeType: 'text/markdown', text }] }
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await readFile(filePath)
    return true
  } catch {
    return false
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const server = createMarkdownHealthServer()
  const transport = new StdioServerTransport()
  await server.connect(transport)
  const shutdown = () => void server.close().finally(() => process.exit(0))
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

