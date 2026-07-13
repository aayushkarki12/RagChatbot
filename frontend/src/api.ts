export interface DocumentOut {
  id: string
  filename: string
  uploaded_at: string
  chunk_count: number
  status: string
  error_message?: string | null
}

export interface Source {
  index: number
  document_id: string
  filename: string
  chunk_index: number
  snippet: string
}

export type ChatEvent =
  | { type: 'session'; session_id: string }
  | { type: 'token'; content: string }
  | { type: 'sources'; sources: Source[] }
  | { type: 'error'; message: string }
  | { type: 'done' }

export interface SessionOut {
  id: string
  created_at: string
  title?: string | null
}

export interface MessageOut {
  id: string
  session_id: string
  role: 'user' | 'assistant'
  content: string
  sources?: Source[] | null
  created_at: string
}

async function parseErrorDetail(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json()
    return body?.detail ?? fallback
  } catch {
    return fallback
  }
}

export async function listDocuments(): Promise<DocumentOut[]> {
  const res = await fetch('/api/documents')
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to list documents'))
  return res.json()
}

export async function uploadDocument(file: File): Promise<DocumentOut> {
  const formData = new FormData()
  formData.append('file', file)
  const res = await fetch('/api/documents/upload', { method: 'POST', body: formData })
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Upload failed'))
  return res.json()
}

export async function deleteDocument(id: string): Promise<void> {
  const res = await fetch(`/api/documents/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Delete failed'))
}

export async function listSessions(): Promise<SessionOut[]> {
  const res = await fetch('/api/sessions')
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to list sessions'))
  return res.json()
}

export async function getSessionMessages(sessionId: string): Promise<MessageOut[]> {
  const res = await fetch(`/api/sessions/${sessionId}/messages`)
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to load session'))
  return res.json()
}

export async function deleteSession(sessionId: string): Promise<void> {
  const res = await fetch(`/api/sessions/${sessionId}`, { method: 'DELETE' })
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Delete failed'))
}

export async function* streamChatMessage(
  message: string,
  sessionId?: string | null,
  documentIds?: string[],
): AsyncGenerator<ChatEvent> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, session_id: sessionId, document_ids: documentIds }),
  })
  if (!res.ok || !res.body) {
    throw new Error(await parseErrorDetail(res, 'Chat request failed'))
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''

    for (const line of lines) {
      if (!line.trim()) continue
      yield JSON.parse(line) as ChatEvent
    }
  }
}
