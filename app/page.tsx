'use client'

import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'
import { AlertTriangle, ArrowUp, Check, Copy, HeartPulse, UserRound } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ChatTimeline, verdictLabels } from '@/components/health/chat-timeline'
import { NotionExport } from '@/components/health/notion-export'
import type { HealthChatMessage } from '@/lib/healthChat'

const transport = new DefaultChatTransport<HealthChatMessage>({
  api: '/api/chat',
  prepareSendMessagesRequest: ({ messages }) => ({
    body: { message: messages.at(-1) },
  }),
})

function messageText(message: HealthChatMessage): string {
  return message.parts.filter((part) => part.type === 'text').map((part) => part.text).join('')
}

function inlineText(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**')
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : part,
  )
}

function PlanText({ text }: { text: string }) {
  return (
    <div className="plan-text">
      {text.split('\n').map((line, index) => {
        const heading = /^(#{1,6})\s+(.+)$/.exec(line)
        const bullet = /^\s*[-*]\s+(.+)$/.exec(line)
        if (heading) return <h3 key={index}>{inlineText(heading[2])}</h3>
        if (bullet) return <div className="plan-bullet" key={index}><span aria-hidden="true">•</span><span>{inlineText(bullet[1])}</span></div>
        return line.trim()
          ? <p key={index}>{inlineText(line)}</p>
          : <div className="plan-space" key={index} />
      })}
    </div>
  )
}

function AssistantMessage({ message, running }: { message: HealthChatMessage; running: boolean }) {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)
  const events = message.parts.flatMap((part) => part.type === 'data-agent-event' ? [part.data] : [])
  const result = message.parts.find((part) => part.type === 'data-result')?.data
  const failure = message.parts.find((part) => part.type === 'data-failure')?.data
  const text = messageText(message)
  const needsSpecialist = result?.review.verdict === 'needs_human_professional'

  async function copyPlan() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setCopyError(false)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopyError(true)
    }
  }

  return (
    <article className="assistant-message">
      <div className="message-heading"><span className="avatar assistant-avatar"><HeartPulse size={18} /></span><strong>Health Coach</strong></div>
      <ChatTimeline events={events} running={running} />
      {needsSpecialist && (
        <section className="notice specialist" role="status">
          <AlertTriangle size={20} aria-hidden="true" />
          <div>
            <h3>Требуется специалист</h3>
            <p>Для этого запроса нужна консультация специалиста. План не сформирован.</p>
            {result.review.issues.length > 0 && <ul>{result.review.issues.map((issue, index) => <li key={index}>{issue}</li>)}</ul>}
          </div>
        </section>
      )}
      {text && !needsSpecialist && <PlanText text={text} />}
      {failure && (
        <section className="notice failure" role="alert">
          <AlertTriangle size={20} aria-hidden="true" />
          <div><strong>{failure.message}</strong>
            {failure.issues.length > 0 && <ul>{failure.issues.map((issue, index) => <li key={index}>{issue}</li>)}</ul>}
          </div>
        </section>
      )}
      {result && (
        <footer className="result-footer">
          <div className="result-meta">
            <span className={'verdict verdict-' + result.review.verdict}>{verdictLabels[result.review.verdict]}</span>
            <span>Оценка {result.finalScore} / 10</span>
            <span>{result.rounds} раунд.</span>
            <span>{(result.durationMs / 1000).toFixed(1)} с</span>
          </div>
          {text && !needsSpecialist && (
            <div className="message-actions">
              <button className="secondary-button" type="button" onClick={copyPlan}>
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? 'Скопировано' : 'Копировать'}
              </button>
              <NotionExport plan={text} />
              {copyError && <span role="alert">Не удалось скопировать текст.</span>}
            </div>
          )}
        </footer>
      )}
    </article>
  )
}

export default function HomePage() {
  const { messages, sendMessage, status, error, clearError } = useChat<HealthChatMessage>({ transport })
  const [input, setInput] = useState('')
  const scrollArea = useRef<HTMLDivElement>(null)
  const busy = status === 'submitted' || status === 'streaming'

  useEffect(() => {
    const area = scrollArea.current
    if (area) area.scrollTop = area.scrollHeight
  }, [messages, status, error])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = input.trim()
    if (!text || busy) return
    clearError()
    setInput('')
    void sendMessage({ text })
  }

  return (
    <main className="chat-shell">
      <header className="chat-header">
        <div className="header-inner">
          <span className="brand-mark"><HeartPulse size={23} aria-hidden="true" /></span>
          <div><h1>Health Coach</h1><p>Личный wellness-помощник</p></div>
        </div>
      </header>
      <div className="chat-scroll" ref={scrollArea}>
        <div className="chat-content">
          {messages.length === 0 && (
            <section className="empty-chat">
              <span className="empty-icon"><HeartPulse size={30} aria-hidden="true" /></span>
              <h2>Чем займёмся сегодня?</h2>
              <p>Опишите свою задачу. Коуч подготовит план, а Safety Reviewer проверит его перед показом.</p>
            </section>
          )}
          {messages.map((message, index) => message.role === 'user' ? (
            <article className="user-message" key={message.id}>
              <span className="avatar user-avatar"><UserRound size={17} aria-hidden="true" /></span>
              <p>{messageText(message)}</p>
            </article>
          ) : message.role === 'assistant' ? (
            <AssistantMessage key={message.id} message={message} running={busy && index === messages.length - 1} />
          ) : null)}
          {status === 'submitted' && <p className="connection-status" role="status">Подключение к агенту…</p>}
          {error && <p className="notice failure" role="alert">Не удалось получить ответ. {error.message}</p>}
        </div>
      </div>
      <div className="composer-wrap">
        <form className="composer" onSubmit={submit}>
          <label className="sr-only" htmlFor="task">Задача для коуча</label>
          <textarea
            id="task"
            placeholder="Напишите задачу для коуча…"
            value={input}
            disabled={busy}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                event.currentTarget.form?.requestSubmit()
              }
            }}
            rows={2}
          />
          <button className="send-button" type="submit" disabled={busy || !input.trim()} aria-label="Отправить">
            <ArrowUp size={21} aria-hidden="true" />
          </button>
        </form>
        <p className="composer-hint">{busy ? 'Агент работает над задачей…' : 'Enter — отправить · Shift + Enter — новая строка'}</p>
      </div>
    </main>
  )
}
