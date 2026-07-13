from pydantic import BaseModel


class ChatRequest(BaseModel):
    session_id: str | None = None
    message: str
    document_ids: list[str] | None = None


class Source(BaseModel):
    index: int
    document_id: str
    filename: str
    chunk_index: int
    snippet: str


class DocumentOut(BaseModel):
    id: str
    filename: str
    uploaded_at: str
    chunk_count: int
    status: str
    error_message: str | None = None


class SessionOut(BaseModel):
    id: str
    created_at: str
    title: str | None = None


class MessageOut(BaseModel):
    id: str
    session_id: str
    role: str
    content: str
    sources: list[Source] | None = None
    created_at: str
