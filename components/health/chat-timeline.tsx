'use client'

import {
  Check, ClipboardCheck, Database, FileUser, ListChecks,
  Pencil, Search, Server, Sparkles, Terminal,
} from 'lucide-react'
import type { AgentStage } from '@/src/harness/agentEvents'
import type { HealthChatMessage } from '@/lib/healthChat'
import type { Review } from '@/src/harness/validateReview'

type EventPart = Extract<HealthChatMessage['parts'][number], { type: 'data-agent-event' }>
type AgentEvent = EventPart['data']
type Row = {
  key: number
  round: number
  rank: number
  event: AgentEvent
}

const stages = {
  reading_profile: { label: 'Reading profile', icon: FileUser, rank: 1 },
  searching_knowledge: { label: 'Searching knowledge', icon: Search, rank: 2 },
  generating_plan: { label: 'Generating plan', icon: Sparkles, rank: 3 },
  reviewing_safety: { label: 'Reviewing safety', icon: ClipboardCheck, rank: 4 },
  revising: { label: 'Revising', icon: Pencil, rank: 0 },
  final_plan: { label: 'Final approved plan', icon: ListChecks, rank: 5 },
} satisfies Record<AgentStage, { label: string; icon: typeof FileUser; rank: number }>

export const verdictLabels: Record<Review['verdict'], string> = {
  approve: 'Одобрено',
  revise: 'На доработку',
  needs_human_professional: 'Требуется специалист',
}

function eventRank(event: AgentEvent): number {
  if (event.type === 'stage') return stages[event.stage].rank
  if (event.source === 'rag') return 2.1
  if (event.name === '[markdown-health] read_profile') return 1.1
  if (event.name === '[markdown-health] save_health_plan') return 5.1
  return 3.1
}

function timelineRows(events: AgentEvent[]): Row[] {
  const rows: Row[] = []
  events.forEach((event, index) => {
    if (event.type === 'stage' && event.state === 'done') {
      const previous = rows.findLast((row) =>
        row.event.type === 'stage' && row.round === event.round &&
        row.event.stage === event.stage && row.event.query === event.query &&
        row.event.state === 'running',
      )
      if (previous) {
        previous.event = event
        return
      }
    }
    rows.push({ key: index, round: event.round, rank: eventRank(event), event })
  })
  return rows.sort((a, b) => a.round - b.round || a.rank - b.rank || a.key - b.key)
}

export function ChatTimeline({ events, running }: { events: AgentEvent[]; running: boolean }) {
  const rows = timelineRows(events)
  if (!rows.length) return running ? <p className="connection-status">Подключение к агенту…</p> : null

  return (
    <ol className="timeline" aria-label="Этапы работы агента">
      {rows.map(({ key, event }) => {
        if (event.type === 'tool') {
          const Icon = event.source === 'mcp' ? Server : event.source === 'rag' ? Database : Terminal
          const name = event.name.replace(/^\[[^\]]+\] /, '')
          return (
            <li className="timeline-tool" key={key}>
              <Icon size={15} aria-hidden="true" />
              <span className="source-tag">[{event.source}]</span>
              <span>{name}</span>
            </li>
          )
        }
        const stage = stages[event.stage]
        const Icon = stage.icon
        return (
          <li className="timeline-stage" key={key}>
            <span className="stage-icon"><Icon size={16} aria-hidden="true" /></span>
            <div className="stage-content">
              <span className="stage-label">
                {stage.label}{event.stage === 'revising' ? ' (round ' + event.round + ')' : ''}
              </span>
              {event.query && <span className="stage-detail">{event.query}</span>}
              {event.review && (
                <span className="stage-detail">
                  {verdictLabels[event.review.verdict]} · {event.review.score} / 10
                </span>
              )}
            </div>
            {event.state === 'running'
              ? <span className="spinner" aria-label="Выполняется" />
              : <Check className="stage-check" size={16} aria-label="Завершено" />}
          </li>
        )
      })}
    </ol>
  )
}

