import path from 'node:path'

export type McpServerConfig = {
  name: string
  command: string
  args: string[]
  env?: Record<string, string>
  enabled: boolean
}

// Все stdio-серверы подключаются одинаково. Пути вычисляются от корня приложения.
export function getMcpServerConfigs(approvalFile: string): McpServerConfig[] {
  const root = process.cwd()
  const notionToken = process.env.NOTION_TOKEN?.trim()
  return [
    {
      name: 'markdown-health',
      command: process.execPath,
      args: [path.join(root, 'src/mcp/markdownHealthServer.ts')],
      env: { HEALTH_MCP_PLAN_APPROVAL_FILE: approvalFile },
      enabled: true,
    },
    {
      name: 'filesystem',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-filesystem@2.5.0', path.join(root, 'data'), path.join(root, 'plans')],
      enabled: true,
    },
    {
      name: 'weather',
      command: 'npx',
      args: ['-y', 'open-meteo-mcp-server@2.5.8'],
      enabled: true,
    },
    {
      name: 'notion',
      command: 'npx',
      args: ['-y', '@notionhq/notion-mcp-server@2.7.0'],
      env: notionToken ? { NOTION_TOKEN: notionToken } : undefined,
      enabled: Boolean(notionToken),
    },
  ]
}
