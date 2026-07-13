import { Sparkles } from 'lucide-react'
import DocumentManager from './DocumentManager'
import SessionList from './SessionList'

interface SidebarProps {
  activeSessionId: string | null
  onSelectSession: (id: string) => void
  onNewChat: () => void
  sessionListRefreshKey: number
  selectedDocumentIds: string[]
  onToggleDocument: (id: string) => void
}

export default function Sidebar({
  activeSessionId,
  onSelectSession,
  onNewChat,
  sessionListRefreshKey,
  selectedDocumentIds,
  onToggleDocument,
}: SidebarProps) {
  return (
    <div className="flex h-full w-72 shrink-0 flex-col bg-black text-neutral-100">
      <div className="flex items-center gap-2 px-4 py-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white">
          <Sparkles size={15} className="text-black" strokeWidth={2.25} />
        </div>
        <span className="text-sm font-semibold text-white">RAG Chat</span>
      </div>

      <div className="scroll-thin-dark flex-1 overflow-y-auto">
        <SessionList
          activeSessionId={activeSessionId}
          onSelectSession={onSelectSession}
          onNewChat={onNewChat}
          refreshKey={sessionListRefreshKey}
        />
        <DocumentManager selectedIds={selectedDocumentIds} onToggle={onToggleDocument} />
      </div>
    </div>
  )
}
