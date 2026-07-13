import { FileText, Loader2, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { deleteDocument, listDocuments, uploadDocument, type DocumentOut } from '../api'

interface DocumentManagerProps {
  selectedIds: string[]
  onToggle: (id: string) => void
}

function StatusBadge({ doc }: { doc: DocumentOut }) {
  if (doc.status === 'ready') {
    return <span className="text-neutral-500">{doc.chunk_count} chunks</span>
  }
  if (doc.status === 'processing') {
    return (
      <span className="inline-flex items-center gap-1 text-amber-400">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
        Processing…
      </span>
    )
  }
  return <span className="text-red-400">{doc.error_message ?? 'Error'}</span>
}

export default function DocumentManager({ selectedIds, onToggle }: DocumentManagerProps) {
  const [documents, setDocuments] = useState<DocumentOut[]>([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const refresh = () => {
    listDocuments()
      .then(setDocuments)
      .catch((e) => setError(e.message))
  }

  useEffect(() => {
    refresh()
  }, [])

  const handleUpload = async (file: File) => {
    setUploading(true)
    setError(null)
    try {
      await uploadDocument(file)
      refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDelete = async (id: string) => {
    setError(null)
    try {
      await deleteDocument(id)
      refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed')
    }
  }

  return (
    <div className="border-t border-neutral-800 p-3">
      <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-neutral-500">
        Documents
      </h2>

      <label
        onDragOver={(e) => {
          e.preventDefault()
          setDragActive(true)
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragActive(false)
          const file = e.dataTransfer.files?.[0]
          if (file) handleUpload(file)
        }}
        className={
          'flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed px-3 py-4 text-center transition-colors duration-150 ' +
          (dragActive
            ? 'border-neutral-500 bg-neutral-800'
            : 'border-neutral-700 hover:border-neutral-500 hover:bg-neutral-800/50')
        }
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.pdf"
          disabled={uploading}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) handleUpload(file)
          }}
          className="sr-only"
        />
        {uploading ? (
          <Loader2 size={18} className="animate-spin text-neutral-300" />
        ) : (
          <Upload size={18} className="text-neutral-500" />
        )}
        <span className="text-xs text-neutral-400">
          {uploading ? 'Uploading…' : 'Drop a file or click to upload'}
        </span>
        <span className="text-[11px] text-neutral-600">TXT or PDF</span>
      </label>

      {error && <p className="mt-2 px-1 text-xs text-red-400">{error}</p>}

      <ul className="mt-2 space-y-0.5">
        {documents.map((doc) => (
          <li
            key={doc.id}
            className="group flex items-center gap-2 rounded-lg px-1.5 py-2 text-xs transition-colors duration-150 hover:bg-neutral-800/50"
          >
            <input
              type="checkbox"
              checked={selectedIds.includes(doc.id)}
              disabled={doc.status !== 'ready'}
              onChange={() => onToggle(doc.id)}
              aria-label={`Scope chat to ${doc.filename}`}
              className="h-3.5 w-3.5 shrink-0 accent-neutral-200"
            />
            <FileText size={14} className="shrink-0 text-neutral-500" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium text-neutral-200">{doc.filename}</div>
              <StatusBadge doc={doc} />
            </div>
            <button
              onClick={() => handleDelete(doc.id)}
              aria-label={`Delete ${doc.filename}`}
              className="shrink-0 rounded p-1 text-neutral-500 opacity-0 transition-opacity duration-150 hover:bg-red-500/10 hover:text-red-400 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 group-hover:opacity-100"
            >
              <Trash2 size={13} />
            </button>
          </li>
        ))}
        {documents.length === 0 && (
          <li className="px-1.5 py-2 text-xs text-neutral-600">No documents uploaded yet.</li>
        )}
      </ul>
    </div>
  )
}
