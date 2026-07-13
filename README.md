# RAG Chatbot

A full-stack Retrieval-Augmented Generation (RAG) chatbot. Upload documents (`.txt`, `.pdf`), and chat with an LLM that answers using relevant chunks retrieved from your documents, with streaming responses and cited sources.

## Stack

**Backend**
- [FastAPI](https://fastapi.tiangolo.com/) — REST API with streaming (NDJSON) chat responses
- [ChromaDB](https://www.trychroma.com/) — vector store for document embeddings
- [OpenAI](https://platform.openai.com/) — embeddings (`text-embedding-3-small`) and chat completions (`gpt-4.1-mini`)
- SQLite — chat sessions, messages, and document metadata
- [LangChain](https://www.langchain.com/) — text splitting utilities

**Frontend**
- React 19 + TypeScript
- Vite
- Tailwind CSS

## Project Structure

```
.
├── app/                  # FastAPI backend
│   ├── main.py           # App entrypoint, CORS, lifespan
│   ├── api.py            # API routes (documents, chat, sessions)
│   ├── config.py         # Settings (env-driven)
│   ├── db.py             # SQLite access layer
│   ├── chunking.py       # Document splitting
│   ├── embedding.py      # OpenAI embedding calls
│   ├── vector_store.py   # ChromaDB integration
│   ├── rag.py            # Retrieval + streaming chat logic
│   ├── prompts.py        # System/prompt templates
│   ├── schemas.py        # Pydantic request/response models
│   └── utils.py          # File text extraction helpers
├── frontend/              # React + Vite single-page app
│   └── src/
│       ├── App.tsx
│       ├── api.ts
│       └── components/    # ChatView, DocumentManager, SessionList, Sidebar
├── uploads/               # Uploaded source documents (gitignored)
└── requirements.txt
```

## Getting Started

### Prerequisites
- Python 3.13+
- Node.js 18+
- An [OpenAI API key](https://platform.openai.com/api-keys)

### Backend Setup

```bash
# from the repo root
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # macOS/Linux

pip install -r requirements.txt
```

Create a `.env` file in the repo root:

```env
OPENAI_API_KEY=sk-...
```

Run the API:

```bash
cd app
fastapi dev main.py
```

The API will be available at `http://localhost:8000`, with docs at `http://localhost:8000/docs`.

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The app will be available at `http://localhost:5173`.

## Configuration

Configurable via environment variables / `.env` (see `app/config.py`):

| Variable | Default | Description |
|---|---|---|
| `OPENAI_API_KEY` | — | Required. Your OpenAI API key |
| `CHAT_MODEL` | `gpt-4.1-mini` | Chat completion model |
| `EMBED_MODEL` | `text-embedding-3-small` | Embedding model |
| `CHUNK_SIZE` | `500` | Document chunk size (tokens) |
| `CHUNK_OVERLAP` | `100` | Overlap between chunks |
| `TOP_K` | `4` | Number of chunks retrieved per query |
| `MAX_HISTORY_TOKENS` | `2000` | Max conversation history sent to the LLM |
| `MAX_UPLOAD_MB` | `20` | Max upload file size |
| `CORS_ORIGINS` | `["http://localhost:5173"]` | Allowed CORS origins |

## API Overview

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/documents/upload` | Upload a document (`.txt`/`.pdf`) for indexing |
| `GET` | `/api/documents` | List uploaded documents |
| `DELETE` | `/api/documents/{document_id}` | Delete a document and its embeddings |
| `POST` | `/api/chat` | Send a chat message; streams an NDJSON response |
| `GET` | `/api/sessions` | List chat sessions |
| `GET` | `/api/sessions/{session_id}/messages` | Get messages for a session |
| `DELETE` | `/api/sessions/{session_id}` | Delete a session and its messages |

## How It Works

1. **Upload** — a document is split into overlapping chunks, embedded via OpenAI, and stored in ChromaDB.
2. **Chat** — a user message is embedded and used to retrieve the top-K most relevant chunks from selected documents.
3. **Generate** — the retrieved chunks and trimmed conversation history are sent to the chat model, and the response is streamed back to the client along with the source chunks used.
