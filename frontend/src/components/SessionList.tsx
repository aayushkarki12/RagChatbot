import { MessageSquare, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { deleteSession, listSessions, type SessionOut } from '../api'

interface SessionListProps {
  activeSessionId: string | null
  onSelectSession: (id: string) => void
  onNewChat: () => void
  refreshKey: number
}

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(diffMs / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString()
}

export default function SessionList({
  activeSessionId,
  onSelectSession,
  onNewChat,
  refreshKey,
}: SessionListProps) {
  const [sessions, setSessions] = useState<SessionOut[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listSessions()
      .then(setSessions)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load sessions'))
  }, [refreshKey])

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await deleteSession(id)
      setSessions((prev) => prev.filter((s) => s.id !== id))
      if (activeSessionId === id) onNewChat()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed')
    }
  }

  return (
    <div className="p-3">
      <button
        onClick={onNewChat}
        className="mb-3 flex w-full items-center justify-center gap-2 rounded-lg border border-neutral-700 px-3 py-2.5 text-sm font-medium text-neutral-100 transition-colors duration-150 hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
      >
        <Plus size={16} strokeWidth={2.25} />
        New chat
      </button>

      {error && <p className="mb-2 px-1 text-xs text-red-400">{error}</p>}

      {sessions.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-2 py-10 text-center">
          <MessageSquare size={28} strokeWidth={1.5} className="text-neutral-600" />
          <p className="text-sm text-neutral-500">No conversations yet</p>
        </div>
      ) : (
        <ul className="space-y-0.5">
          {sessions.map((s) => {
            const isActive = s.id === activeSessionId
            return (
              <li
                key={s.id}
                onClick={() => onSelectSession(s.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSelectSession(s.id)
                }}
                className={
                  'group flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ' +
                  (isActive ? 'bg-neutral-800 text-white' : 'text-neutral-300 hover:bg-neutral-800/60')
                }
              >
                <span className="truncate">{s.title ?? relativeTime(s.created_at)}</span>
                <button
                  onClick={(e) => handleDelete(s.id, e)}
                  aria-label="Delete conversation"
                  className="ml-2 shrink-0 rounded p-1 text-neutral-500 opacity-0 transition-opacity duration-150 hover:bg-red-500/10 hover:text-red-400 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 group-hover:opacity-100"
                >
                  <Trash2 size={14} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
