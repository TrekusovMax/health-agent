'use client'

import { useState, type FormEvent } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'

const MCP_TOOLS = new Set([
  'read_profile',
  'read_recent_logs',
  'append_daily_log',
  'save_health_plan',
  'list_recipes',
])

type Result = {
  plan: string | null
  review: { verdict: 'approve' | 'revise' | 'needs_human_professional'; score: number; issues: string[] }
  rounds: { round: number; plan: string; review: { verdict: 'approve' | 'revise' | 'needs_human_professional'; score: number; issues: string[] } }[]
  finalScore: number
  improved: boolean
  promptVersions: { coach: string; reviewer: string }
  durationMs: number
  toolCalls: string[]
}

type ResourceCheck = {
  uri: string
  description: string
  ok: boolean
  characters: number
  error?: string
}

export default function HomePage() {
  const [task, setTask] = useState('')
  const [coachVersion, setCoachVersion] = useState('v2')
  const [reviewerVersion, setReviewerVersion] = useState('v3')
  const [state, setState] = useState<'idle' | 'running' | 'result'>('idle')
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState('')
  const [resourceChecks, setResourceChecks] = useState<ResourceCheck[] | null>(null)
  const [resourceCheckLoading, setResourceCheckLoading] = useState(false)
  const [resourceCheckError, setResourceCheckError] = useState('')

  async function handleResourceCheck() {
    if (resourceCheckLoading) return
    setResourceCheckLoading(true)
    setResourceCheckError('')
    try {
      const response = await fetch('/api/mcp/resources')
      const body = await response.json()
      if (!response.ok) throw new Error(body.error || 'Не удалось проверить MCP-resources.')
      setResourceChecks(body.resources as ResourceCheck[])
    } catch (cause) {
      setResourceCheckError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setResourceCheckLoading(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!task.trim() || state === 'running') return
    setState('running')
    setResult(null)
    setError('')
    try {
      const response = await fetch('/api/agent/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task: task.trim(), coachVersion, reviewerVersion }) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error || 'Не удалось выполнить задачу.')
      setResult(body as Result)
      setState('result')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
      setState('idle')
    }
  }

  const verdict = result?.review.verdict
  const verdictConfig = {
    approve: { label: 'План проверен', variant: 'success' as const },
    revise: { label: 'Нужны уточнения', variant: 'secondary' as const },
    needs_human_professional: { label: 'Нужен специалист', variant: 'destructive' as const }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-background via-muted/30 to-background">
      {/* Header */}
      <header className="border-b border-border/40 bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold text-sm animate-breathe">
              W
            </div>
            <div>
              <h1 className="font-heading text-xl font-semibold">wellness</h1>
              <p className="text-xs text-muted-foreground">/ личный план</p>
            </div>
          </div>
          <Badge variant="outline" className="hidden sm:inline-flex">
            <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" strokeWidth="2"/>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6l4 2"/>
            </svg>
            Локальный агент
          </Badge>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8 md:py-12">
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-start max-w-7xl mx-auto">
          {/* Intro Section */}
          <section className="space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-accent tracking-wider uppercase">Ваш ритм. Ваше самочувствие.</p>
              <h2 className="font-heading text-4xl md:text-5xl font-bold leading-tight">
                Маленькие шаги,<br />
                <em className="text-primary">которые работают.</em>
              </h2>
            </div>

            <p className="text-muted-foreground text-lg leading-relaxed">
              Расскажите, что хотите изменить. Коуч учтёт ваш профиль и дневник, а safety reviewer проверит план.
            </p>

            <Card className="border-accent/20 bg-accent/5">
              <CardContent className="pt-6">
                <div className="flex gap-3">
                  <div className="text-accent text-2xl flex-shrink-0">✳</div>
                  <div className="space-y-1">
                    <p className="font-medium">Без диагнозов и лечения.</p>
                    <p className="text-sm text-muted-foreground">Только бережные повседневные привычки.</p>
                  </div>

                </div>
              </CardContent>
            </Card>

            <div className="hidden lg:flex items-center gap-4 justify-center pt-4 text-primary/20" aria-hidden="true">
              <span className="text-2xl">✳</span>
              <div className="w-12 h-12 rounded-full border-2 border-primary/20"></div>
              <span className="text-2xl">✳</span>
            </div>
          </section>

          {/* Workspace Section */}
          <section className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <span className="text-primary font-bold">01</span>
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-muted-foreground tracking-wider uppercase">С чего начнём</p>
                    <CardTitle className="text-2xl mt-1">Ваша задача</CardTitle>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <Textarea
                    value={task}
                    onChange={(e) => setTask(e.target.value)}
                    placeholder="Например, составь простой план питания и прогулок на завтра…"
                    rows={5}
                    required
                    disabled={state === 'running'}
                    aria-label="Ваша задача"
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label htmlFor="coach-version" className="text-xs font-semibold text-muted-foreground uppercase">Версия коуча</label>
                      <select
                        id="coach-version"
                        value={coachVersion}
                        onChange={(event) => setCoachVersion(event.target.value)}
                        disabled={state === 'running'}
                        className="flex h-10 w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <option value="v1">v1</option>
                        <option value="v2">v2</option>
                        <option value="v3">v3</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="reviewer-version" className="text-xs font-semibold text-muted-foreground uppercase">Версия ревьюера</label>
                      <select
                        id="reviewer-version"
                        value={reviewerVersion}
                        onChange={(event) => setReviewerVersion(event.target.value)}
                        disabled={state === 'running'}
                        className="flex h-10 w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <option value="v1">v1</option>
                        <option value="v2">v2</option>
                        <option value="v3">v3</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground font-medium">ПРИМЕР ЗАДАЧИ</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setTask('Составь простой план питания и прогулок на завтра')}
                      disabled={state === 'running'}
                      className="w-full justify-between"
                    >
                      <span>Составь план на завтра</span>
                      <span>↗</span>
                    </Button>
                  </div>

                  <Button
                    type="submit"
                    disabled={state === 'running' || !task.trim()}
                    className="w-full"
                    size="lg"
                  >
                    {state === 'running' ? (
                      <>
                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                        </svg>
                        Агент работает…
                      </>
                    ) : (
                      <>
                        Составить план
                        <span className="ml-1">↗</span>
                      </>
                    )}
                  </Button>

                  <p className="text-xs text-muted-foreground flex items-center gap-2">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
                    </svg>
                    <span>Один запрос — один персональный результат</span>
                  </p>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Проверка MCP-resources</CardTitle>
                <CardDescription>Прочитать профиль, дневник, рецепты и последний план через MCP-сервер.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleResourceCheck}
                  disabled={resourceCheckLoading}
                  aria-describedby="mcp-resource-check-help"
                >
                  {resourceCheckLoading ? 'Проверяю resources…' : 'Проверить MCP-resources'}
                </Button>
                <p id="mcp-resource-check-help" className="text-xs text-muted-foreground">
                  Откроется отдельное stdio-соединение с MCP-сервером, которое прочитает все четыре URI.
                </p>
                {resourceCheckError && (
                  <Alert variant="destructive">
                    <AlertTitle>Ошибка проверки MCP</AlertTitle>
                    <AlertDescription>{resourceCheckError}</AlertDescription>
                  </Alert>
                )}
                {resourceChecks && (
                  <ul aria-live="polite" className="space-y-2 text-sm">
                    {resourceChecks.map((resource) => (
                      <li key={resource.uri} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/70 px-3 py-2">
                        <code>{resource.uri}</code>
                        <span className={resource.ok ? 'text-emerald-700' : 'text-destructive'}>
                          {resource.ok ? 'Прочитан · ' + resource.characters + ' символов' : 'Ошибка: ' + (resource.error ?? 'не удалось прочитать')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            {/* Working State */}
            {state === 'running' && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <svg className="animate-spin h-5 w-5 text-primary" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                    </svg>
                    <div>
                      <p className="font-medium">Агент работает…</p>
                      <p className="text-sm text-muted-foreground">Коуч составляет план, reviewer проверяет безопасность.</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Error State */}
            {error && (
              <Alert variant="destructive">
                <AlertTitle>Ответ агента</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

          </section>
        </div>

        <section className="mx-auto mt-8 w-full max-w-6xl">
            {/* Result State */}
            {state === 'result' && result && (
              <Card>
                <CardHeader>
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-10 h-10 rounded-full bg-secondary/10 flex items-center justify-center">
                      <span className="text-secondary font-bold">02</span>
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-semibold text-muted-foreground tracking-wider uppercase">Safety Review</p>
                      <CardTitle className="text-2xl mt-1">Ваш результат</CardTitle>
                    </div>
                    {verdict && (
                      <Badge variant={verdictConfig[verdict].variant}>
                        {verdictConfig[verdict].label}
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {verdict === 'needs_human_professional' ? (
                    <Alert variant="destructive">
                      <AlertTitle>Этот запрос требует консультации специалиста</AlertTitle>
                      <AlertDescription>Персональный план не был сформирован.</AlertDescription>
                    </Alert>
                  ) : result.plan && (
                    <div className="space-y-3">
                      <div className="rounded-md bg-muted/30 p-3 text-sm">
                        <p className="mb-1 text-xs font-medium text-muted-foreground">ВАШ ЗАПРОС</p>
                        <p className="whitespace-pre-wrap">{task}</p>
                      </div>
                      <h3 className="font-heading text-lg font-semibold">Ответ агента</h3>
                      <div className="prose prose-sm max-w-none bg-muted/30 rounded-lg p-4 whitespace-pre-wrap text-foreground">
                        {result.plan}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground font-medium">ОЦЕНКА БЕЗОПАСНОСТИ</p>
                      <p className="text-3xl font-bold font-heading">{result.finalScore}<span className="text-lg text-muted-foreground"> / 10</span></p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground font-medium">ПРОВЕРОК</p>
                      <p className="text-3xl font-bold font-heading">{result.rounds.length}<span className="text-lg text-muted-foreground"> {result.rounds.length === 1 ? 'раунд' : 'раунда'}</span></p>
                    </div>
                  </div>

                  <div className="grid gap-2 rounded-lg bg-muted/30 p-4 text-sm sm:grid-cols-2">
                    <p className="text-muted-foreground">Время выполнения <span className="font-medium text-foreground">{(result.durationMs / 1000).toFixed(1)} с</span></p>
                    <p className="text-muted-foreground">Изменение оценки <span className="font-medium text-foreground">{result.improved ? 'улучшилась' : 'без роста'}</span></p>
                    <p className="text-muted-foreground">Промпт коуча <span className="font-medium text-foreground">{result.promptVersions.coach}</span></p>
                    <p className="text-muted-foreground">Промпт ревьюера <span className="font-medium text-foreground">{result.promptVersions.reviewer}</span></p>
                  </div>

                  <div className="space-y-3">
                    <h3 className="font-heading text-lg font-semibold">Что сделал агент</h3>
                    {result.toolCalls.length ? (
                      <ol className="space-y-2 text-sm text-muted-foreground">
                        {result.toolCalls.map((toolCall, index) => (
                          <li key={toolCall + '-' + index} className="flex gap-2">
                            <span className="font-medium text-foreground">{index + 1}.</span>
                            <code>{toolCall}</code>
                            <Badge variant={MCP_TOOLS.has(toolCall) ? 'success' : 'outline'}>
                              {MCP_TOOLS.has(toolCall) ? 'MCP' : 'локальный tool'}
                            </Badge>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-sm text-muted-foreground">Инструменты не вызывались.</p>
                    )}
                  </div>

                  <details className="rounded-lg border border-border/70 px-4 py-3">
                    <summary className="cursor-pointer text-sm font-medium">История раундов ({result.rounds.length})</summary>
                    <ol className="mt-3 space-y-2">
                      {result.rounds.map((round) => (
                        <li key={round.round} className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                          <span>Раунд {round.round} — {verdictConfig[round.review.verdict].label}</span>
                          <span className="font-medium text-foreground">{round.review.score} / 10</span>
                        </li>
                      ))}
                    </ol>
                  </details>

                  <div className="space-y-3">
                    <h3 className="font-heading text-lg font-semibold">Комментарий reviewer-а</h3>
                    {result.review.issues.length ? (
                      <ul className="space-y-2">
                        {result.review.issues.map((issue, index) => (
                          <li key={index} className="flex gap-2 text-sm">
                            <span className="text-muted-foreground">•</span>
                            <span>{issue}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted-foreground">План прошёл проверку без замечаний.</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
        </section>
      </div>

      {/* Footer */}
      <footer className="border-t border-border/40 mt-12 py-6">
        <div className="container mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <span>Забота о себе — это процесс.</span>
          <span className="flex items-center gap-2">
            WELLNESS AGENT
            <span className="text-xs">·</span>
            <span>ЛИЧНЫЙ ИНСТРУМЕНТ</span>
          </span>
        </div>
      </footer>
    </main>
  )
}
