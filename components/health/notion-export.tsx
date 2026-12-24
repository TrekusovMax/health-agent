'use client'

import { useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

type ExportState =
  | { status: 'idle' | 'sending' }
  | { status: 'success'; url: string }
  | { status: 'error'; message: string }

export function NotionExport({ plan }: { plan: string }) {
  const [state, setState] = useState<ExportState>({ status: 'idle' })

  async function sendToNotion() {
    if (state.status === 'sending' || state.status === 'success') return
    setState({ status: 'sending' })
    try {
      const response = await fetch('/api/notion/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error || 'Notion отклонил запрос.')
      if (typeof body.url !== 'string' || !body.url.startsWith('https://'))
        throw new Error('Notion не вернул ссылку. Проверьте Wellness перед повтором.')
      setState({ status: 'success', url: body.url })
    } catch (error) {
      setState({
        status: 'error',
        message: error instanceof Error && error.message !== 'Failed to fetch'
          ? error.message
          : 'Нет ответа сервера. Проверьте Wellness перед повтором, чтобы избежать дубликата.',
      })
    }
  }

  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={sendToNotion}
        disabled={state.status === 'sending' || state.status === 'success'}
      >
        {state.status === 'sending' ? 'Отправляю в Notion…' : 'Отправить в Notion'}
      </Button>
      <div aria-live="polite">
        {state.status === 'success' && (
          <Alert variant="success">
            <AlertTitle>План отправлен в Notion</AlertTitle>
            <AlertDescription>
              <a className="underline underline-offset-4" href={state.url} target="_blank" rel="noreferrer">
                Открыть созданную страницу
              </a>
            </AlertDescription>
          </Alert>
        )}
        {state.status === 'error' && (
          <Alert variant="destructive">
            <AlertTitle>Ошибка отправки в Notion</AlertTitle>
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  )
}
