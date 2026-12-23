import path from 'node:path'
import { NextResponse } from 'next/server'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

export const runtime = 'nodejs'

export async function GET() {
  const projectRoot = process.cwd()
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(projectRoot, 'src/mcp/markdownHealthServer.ts')],
    cwd: projectRoot,
    stderr: 'inherit',
  })
  const client = new Client({ name: 'health-agent-ui-resource-check', version: '1.0.0' })

  try {
    await client.connect(transport)
    const { resources } = await client.listResources()
    const checks = await Promise.all(resources.map(async (resource) => {
      try {
        const result = await client.readResource({ uri: resource.uri })
        const characters = result.contents.reduce(
          (total, content) => total + ('text' in content ? content.text.length : 0),
          0,
        )
        return {
          uri: resource.uri,
          description: resource.description ?? resource.name,
          ok: true,
          characters,
        }
      } catch (error) {
        return {
          uri: resource.uri,
          description: resource.description ?? resource.name,
          ok: false,
          characters: 0,
          error: error instanceof Error ? error.message : String(error),
        }
      }
    }))
    return NextResponse.json({ resources: checks })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('Ошибка чтения MCP-resources:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  } finally {
    await client.close().catch(() => undefined)
  }
}
