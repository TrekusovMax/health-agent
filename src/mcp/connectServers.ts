import { MCPServerStdio } from '@openai/agents'
import path from 'node:path'
import { getMcpServerConfigs } from './servers.config.ts'

export async function connectMcpServers(
  approvalFile: string,
  onCall: (name: string) => void,
): Promise<MCPServerStdio[]> {
  const servers: MCPServerStdio[] = []
  try {
    for (const config of getMcpServerConfigs(approvalFile)) {
      if (!config.enabled) continue
      const server = new MCPServerStdio({
        name: config.name,
        command: config.command,
        args: config.args,
        cwd: process.cwd(),
        env: {
          npm_config_cache: path.join(process.cwd(), '.npm-cache'),
          ...config.env,
        },
        clientSessionTimeoutSeconds: 120,
        cacheToolsList: true,
      })
      servers.push(server)
      await server.connect()
      // Сохраняем источник при вызове, передавая исходные имя и аргументы серверу.
      const callTool = server.callTool.bind(server)
      server.callTool = async (name, args) => {
        onCall('[' + config.name + '] ' + name)
        return callTool(name, args)
      }
    }
    return servers
  } catch (error) {
    await closeMcpServers(servers)
    throw error
  }
}

export async function closeMcpServers(servers: MCPServerStdio[]): Promise<void> {
  await Promise.allSettled(servers.map((server) => server.close()))
}
