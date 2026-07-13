import { useState } from 'react'
import ChatView from './components/ChatView'
import Sidebar from './components/Sidebar'

function App() {
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([])
  const [sessionListRefreshKey, setSessionListRefreshKey] = useState(0)

  const handleSessionCreated = (id: string) => {
    setSessionId(id)
    setSessionListRefreshKey((k) => k + 1)
  }

  const toggleDocument = (id: string) => {
    setSelectedDocumentIds((prev) =>
      prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id],
    )
  }

  return (
    <div className="flex h-screen font-sans">
      <Sidebar
        activeSessionId={sessionId}
        onSelectSession={setSessionId}
        onNewChat={() => setSessionId(null)}
        sessionListRefreshKey={sessionListRefreshKey}
        selectedDocumentIds={selectedDocumentIds}
        onToggleDocument={toggleDocument}
      />
      <ChatView
        sessionId={sessionId}
        documentIds={selectedDocumentIds}
        onSessionCreated={handleSessionCreated}
      />
    </div>
  )
}

export default App
