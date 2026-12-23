import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
)
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [path.join(projectRoot, 'src/mcp/markdownHealthServer.ts')],
  cwd: projectRoot,
  stderr: 'inherit',
})
const client = new Client({
  name: 'markdown-health-inspector',
  version: '1.0.0',
})

try {
  await client.connect(transport)
  const [tools, resources] = await Promise.all([
    client.listTools(),
    client.listResources(),
  ])
  console.log('Tools:')
  for (const tool of tools.tools)
    console.log('- ' + tool.name + ': ' + (tool.description ?? ''))
  console.log('\nResources:')
  for (const resource of resources.resources) {
    const result = await client.readResource({ uri: resource.uri })
    const contents = result.contents ?? []
    const textLength = contents.reduce(
      (total, content) => total + ('text' in content ? content.text.length : 0),
      0,
    )
    console.log(
      '- ' + resource.uri + ': ' + (resource.description ?? resource.name) + ' — прочитан (' + textLength + ' символов)',
    )
  }
} finally {
  await client.close()
}

