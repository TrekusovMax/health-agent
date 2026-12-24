import 'dotenv/config'
import path from 'node:path'
import { access, readFile } from 'node:fs/promises'
import { closeMcpServers, connectMcpServers } from '../src/mcp/connectServers.ts'

const servers = await connectMcpServers(path.join(process.cwd(), 'runs', '.inspect-approval'), () => {})
try {
  for (const server of servers) {
    const tools = await server.listTools()
    console.log('\n[' + server.name + '] ' + tools.length + ' tools')
    for (const tool of tools) console.log('  ' + tool.name)
    if (process.argv.includes('--schemas') && server.name === 'weather') {
      for (const tool of tools.filter((item) => ['geocoding', 'weather_forecast'].includes(item.name))) {
        console.log(JSON.stringify(tool, null, 2))
      }
    }
    if (process.argv.includes('--weather') && server.name === 'weather') {
      const profile = await readFile(path.join(process.cwd(), 'data/profile.md'), 'utf8')
      const city = profile.match(/^- Город:\s*([^\n(\r.]+)/m)?.[1].trim()
      if (!city) throw new Error('В профиле не указан город.')
      const locations = await server.callTool('geocoding', { name: city, count: 3 })
      const locationText = locations.find((item) => item.type === 'text')?.text
      const location = locationText ? JSON.parse(locationText).results?.[0] : null
      if (!location) throw new Error('Город не найден: ' + city)
      console.log('Геокодирование:', location.name, location.latitude, location.longitude)
      const forecast = await server.callTool('weather_forecast', {
        latitude: location.latitude,
        longitude: location.longitude,
        daily: ['weather_code', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_probability_max', 'wind_gusts_10m_max'],
        timezone: 'auto',
        forecast_days: 2,
      })
      console.log('Прогноз:', JSON.stringify(forecast))
    }
    if (process.argv.includes('--save-plan') && server.name === 'filesystem') {
      const date = new Date().toLocaleDateString('sv-SE')
      const target = path.join(process.cwd(), 'plans', date + '.md')
      const exists = await access(target).then(() => true, () => false)
      if (exists) throw new Error('Файл уже существует: ' + target)
      const markdown = await readFile(path.join(process.cwd(), 'data/output.md'), 'utf8')
      const result = await server.callTool('write_file', { path: target, content: markdown })
      const readBack = await server.callTool('read_text_file', { path: target })
      if (readBack[0]?.type !== 'text' || readBack[0].text !== markdown)
        throw new Error('Запись файла не подтверждена: ' + JSON.stringify(result))
      console.log('План записан и прочитан:', target)
    }
  }
} finally {
  await closeMcpServers(servers)
}
