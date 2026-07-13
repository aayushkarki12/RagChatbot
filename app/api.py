import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse

import vector_store
from chunking import split_text
from config import settings
from db import (
    add_message,
    create_document,
    create_session,
    delete_document_row,
    delete_messages_for_session,
    delete_session_row,
    get_db,
    get_document,
    get_messages,
    get_session,
    list_documents,
    list_sessions,
    mark_document_error,
    mark_document_ready,
)
from embedding import create_embeddings
from rag import stream_chat_response, trim_history
from schemas import ChatRequest, DocumentOut, MessageOut, SessionOut
from utils import EmptyDocumentError, UnsupportedFileType, extract_text

router = APIRouter()

ALLOWED_EXTENSIONS = {"txt", "pdf"}


@router.post("/documents/upload", response_model=DocumentOut)
async def upload_document(file: UploadFile = File(...)):
    if not file.filename or "." not in file.filename:
        raise HTTPException(status_code=400, detail="File must have an extension")

    ext = file.filename.rsplit(".", 1)[-1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=415, detail=f"Unsupported file type: .{ext}")

    contents = await file.read()
    if len(contents) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large")

    try:
        text = extract_text(contents, file.filename)
    except UnsupportedFileType as e:
        raise HTTPException(status_code=415, detail=str(e))
    except EmptyDocumentError as e:
        raise HTTPException(status_code=400, detail=str(e))

    document_id = str(uuid.uuid4())
    uploaded_at = datetime.now(timezone.utc).isoformat()

    with get_db() as conn:
        create_document(conn, document_id, file.filename, uploaded_at)

    try:
        chunks = split_text(text, document_id, file.filename)
        embeddings = create_embeddings([c["text"] for c in chunks])
        vector_store.add_document_chunks(document_id, file.filename, chunks, embeddings)
    except Exception:
        vector_store.delete_document(document_id)
        with get_db() as conn:
            mark_document_error(conn, document_id, "Failed to process document")
        raise HTTPException(status_code=500, detail="Failed to process document")

    with get_db() as conn:
        mark_document_ready(conn, document_id, len(chunks))
        doc = get_document(conn, document_id)

    return DocumentOut(**doc)


@router.get("/documents", response_model=list[DocumentOut])
def get_documents():
    with get_db() as conn:
        docs = list_documents(conn)
    return [DocumentOut(**d) for d in docs]


@router.delete("/documents/{document_id}")
def remove_document(document_id: str):
    with get_db() as conn:
        doc = get_document(conn, document_id)
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        vector_store.delete_document(document_id)
        delete_document_row(conn, document_id)

    return {"status": "deleted"}


@router.post("/chat")
def chat(payload: ChatRequest):
    now = datetime.now(timezone.utc).isoformat()

    with get_db() as conn:
        if payload.session_id:
            session = get_session(conn, payload.session_id)
            if not session:
                raise HTTPException(status_code=404, detail="Session not found")
            session_id = payload.session_id
        else:
            session_id = str(uuid.uuid4())
            create_session(conn, session_id, now)

        history_rows = get_messages(conn, session_id)
        add_message(conn, str(uuid.uuid4()), session_id, "user", payload.message, None, now)

    history = [{"role": r["role"], "content": r["content"]} for r in history_rows]
    trimmed_history = trim_history(history, settings.max_history_tokens)

    def persist(full_answer: str, sources: list[dict]):
        with get_db() as conn:
            add_message(
                conn,
                str(uuid.uuid4()),
                session_id,
                "assistant",
                full_answer,
                json.dumps(sources),
                datetime.now(timezone.utc).isoformat(),
            )

    def event_stream():
        yield json.dumps({"type": "session", "session_id": session_id}) + "\n"
        yield from stream_chat_response(
            payload.message,
            history=trimmed_history,
            document_ids=payload.document_ids,
            on_complete=persist,
        )

    return StreamingResponse(event_stream(), media_type="application/x-ndjson")


@router.get("/sessions", response_model=list[SessionOut])
def get_sessions():
    with get_db() as conn:
        sessions = list_sessions(conn)
    return [SessionOut(**s) for s in sessions]


@router.get("/sessions/{session_id}/messages", response_model=list[MessageOut])
def get_session_messages(session_id: str):
    with get_db() as conn:
        session = get_session(conn, session_id)
        if not session:
            raise HTTPException(status_code=404, detail="Session not found")
        rows = get_messages(conn, session_id)

    return [
        MessageOut(
            id=row["id"],
            session_id=row["session_id"],
            role=row["role"],
            content=row["content"],
            sources=json.loads(row["sources_json"]) if row["sources_json"] else None,
            created_at=row["created_at"],
        )
        for row in rows
    ]


@router.delete("/sessions/{session_id}")
def remove_session(session_id: str):
    with get_db() as conn:
        session = get_session(conn, session_id)
        if not session:
            raise HTTPException(status_code=404, detail="Session not found")
        delete_messages_for_session(conn, session_id)
        delete_session_row(conn, session_id)

    return {"status": "deleted"}
