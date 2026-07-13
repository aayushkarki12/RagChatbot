import { Filter, Send, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { getSessionMessages, streamChatMessage, type MessageOut, type Source } from '../api'

interface Message {
  role: 'user' | 'assistant'
  content: string
  sources?: Source[] | null
}

interface ChatViewProps {
  sessionId: string | null
  documentIds: string[]
  onSessionCreated: (sessionId: string) => void
}

const EXAMPLE_PROMPTS = [
  'Summarize the key points in my documents',
  'What are the main recommendations?',
  'Are there any risks or open questions?',
]

function toLocalMessages(rows: MessageOut[]): Message[] {
  return rows.map((r) => ({ role: r.role, content: r.content, sources: r.sources }))
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 py-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 animate-dot-pulse rounded-full bg-neutral-400 dark:bg-neutral-500"
          style={{ animationDelay: `${i * 160}ms` }}
        />
      ))}
    </div>
  )
}

export default function ChatView({ sessionId, documentIds, onSessionCreated }: ChatViewProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const streamedIntoSessionId = useRef<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    if (sessionId === streamedIntoSessionId.current) return

    if (!sessionId) {
      setMessages([])
      return
    }

    getSessionMessages(sessionId)
      .then((rows) => setMessages(toLocalMessages(rows)))
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load session'))
  }, [sessionId])

  const appendToLastAssistant = (content: string) => {
    setMessages((prev) => {
      const next = [...prev]
      const last = next[next.length - 1]
      next[next.length - 1] = { ...last, content: last.content + content }
      return next
    })
  }

  const setLastAssistantSources = (sources: Source[]) => {
    setMessages((prev) => {
      const next = [...prev]
      next[next.length - 1] = { ...next[next.length - 1], sources }
      return next
    })
  }

  const sendText = async (text: string) => {
    if (!text || sending) return

    setMessages((prev) => [
      ...prev,
      { role: 'user', content: text },
      { role: 'assistant', content: '' },
    ])
    setInput('')
    setSending(true)
    setError(null)

    try {
      for await (const event of streamChatMessage(text, sessionId, documentIds)) {
        if (event.type === 'session') {
          streamedIntoSessionId.current = event.session_id
          if (event.session_id !== sessionId) onSessionCreated(event.session_id)
        } else if (event.type === 'token') {
          appendToLastAssistant(event.content)
        } else if (event.type === 'sources') {
          setLastAssistantSources(event.sources)
        } else if (event.type === 'error') {
          setError(event.message)
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chat request failed')
    } finally {
      setSending(false)
    }
  }

  const handleSend = () => sendText(input.trim())

  const isEmpty = messages.length === 0

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-white dark:bg-black">
      <header className="flex items-center justify-between border-b border-neutral-200 px-6 py-4 dark:border-neutral-800">
        <h1 className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">Chat</h1>
        {documentIds.length > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
            <Filter size={12} />
            Scoped to {documentIds.length} document{documentIds.length > 1 ? 's' : ''}
          </span>
        )}
      </header>

      <div className="scroll-thin flex-1 overflow-y-auto">
        {isEmpty ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 dark:bg-neutral-900">
              <Sparkles size={22} className="text-neutral-700 dark:text-neutral-300" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-neutral-800 dark:text-neutral-100">
                Ask anything about your documents
              </h2>
              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                Answers are grounded in what you've uploaded, with sources cited.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {EXAMPLE_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => sendText(prompt)}
                  className="rounded-full border border-neutral-200 px-3 py-1.5 text-xs text-neutral-600 transition-colors duration-150 hover:border-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-neutral-500 dark:hover:bg-neutral-900 dark:hover:text-neutral-100"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl space-y-6 px-6 py-6">
            {messages.map((m, i) => {
              const isLast = i === messages.length - 1
              const isStreaming = sending && isLast && m.role === 'assistant'
              return (
                <div key={i} className="animate-fade-in-up">
                  {m.role === 'user' ? (
                    <div className="ml-auto max-w-[75%] rounded-3xl bg-neutral-100 px-4 py-2.5 text-sm text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100">
                      {m.content}
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-900 dark:bg-white">
                        <Sparkles size={12} className="text-white dark:text-black" />
                      </div>
                      <div className="min-w-0 max-w-[85%] pt-0.5 text-sm text-neutral-900 dark:text-neutral-100">
                        {m.content === '' && isStreaming ? (
                          <TypingIndicator />
                        ) : (
                          <span className="whitespace-pre-wrap">
                            {m.content}
                            {isStreaming && (
                              <span className="animate-caret ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 bg-neutral-900 align-middle dark:bg-neutral-100" />
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  {m.sources && m.sources.length > 0 && (
                    <div className="ml-9 mt-2 flex flex-wrap gap-1.5">
                      {m.sources.map((s) => (
                        <span
                          key={s.index}
                          title={s.snippet}
                          className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[11px] text-neutral-600 transition-colors duration-150 hover:border-neutral-400 hover:text-neutral-900 dark:border-neutral-700 dark:bg-black dark:text-neutral-400 dark:hover:border-neutral-500 dark:hover:text-neutral-100"
                        >
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            [{s.index}]
                          </span>
                          {s.filename}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="border-t border-neutral-200 px-6 py-4 dark:border-neutral-800">
        {error && (
          <p className="mx-auto mb-2 max-w-2xl text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}

        <div className="mx-auto flex max-w-2xl items-center gap-2 rounded-xl border border-neutral-200 bg-white px-2 py-1.5 shadow-sm transition-colors duration-150 focus-within:border-neutral-400 dark:border-neutral-700 dark:bg-neutral-900 dark:focus-within:border-neutral-500">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSend()
            }}
            placeholder="Ask a question…"
            className="flex-1 bg-transparent px-2 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-100 dark:placeholder:text-neutral-500"
          />
          <button
            onClick={handleSend}
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-white transition-colors duration-150 hover:bg-neutral-700 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400 dark:bg-white dark:text-black dark:hover:bg-neutral-200 dark:disabled:bg-neutral-800 dark:disabled:text-neutral-600"
          >
            <Send size={15} />
          </button>
        </div>
      </div>
    </div>
  )
}
