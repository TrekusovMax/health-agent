'use client'

import { useState } from 'react'
import { ExternalLink, Send } from 'lucide-react'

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
      if (typeof body.url !== 'string' || !body.url.startsWith('https://')) {
        throw new Error('Notion не вернул ссылку. Проверьте Wellness перед повтором.')
      }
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
    <div className="notion-export">
      <button className="secondary-button" type="button" onClick={sendToNotion} disabled={state.status === 'sending' || state.status === 'success'}>
        <Send size={16} aria-hidden="true" />
        {state.status === 'sending' ? 'Отправка…' : state.status === 'success' ? 'Сохранено в Notion' : 'В Notion'}
      </button>
      {state.status === 'success' && (
        <a href={state.url} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Открыть</a>
      )}
      {state.status === 'error' && <p role="alert">{state.message}</p>}
    </div>
  )
}
