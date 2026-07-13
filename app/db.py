import sqlite3
from contextlib import contextmanager

from config import settings

SCHEMA = """
CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    filename TEXT NOT NULL,
    uploaded_at TEXT NOT NULL,
    chunk_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'processing',
    error_message TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    title TEXT
);

CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES sessions(id),
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    sources_json TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id);
"""


def get_raw_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(settings.sqlite_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    conn = get_raw_connection()
    try:
        conn.execute("PRAGMA journal_mode = WAL")
        conn.executescript(SCHEMA)
        conn.commit()
    finally:
        conn.close()


@contextmanager
def get_db():
    conn = get_raw_connection()
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def create_document(conn: sqlite3.Connection, doc_id: str, filename: str, uploaded_at: str) -> None:
    conn.execute(
        "INSERT INTO documents (id, filename, uploaded_at, chunk_count, status) "
        "VALUES (?, ?, ?, 0, 'processing')",
        (doc_id, filename, uploaded_at),
    )


def mark_document_ready(conn: sqlite3.Connection, doc_id: str, chunk_count: int) -> None:
    conn.execute(
        "UPDATE documents SET status = 'ready', chunk_count = ? WHERE id = ?",
        (chunk_count, doc_id),
    )


def mark_document_error(conn: sqlite3.Connection, doc_id: str, error_message: str) -> None:
    conn.execute(
        "UPDATE documents SET status = 'error', error_message = ? WHERE id = ?",
        (error_message, doc_id),
    )


def list_documents(conn: sqlite3.Connection) -> list[dict]:
    rows = conn.execute("SELECT * FROM documents ORDER BY uploaded_at DESC").fetchall()
    return [dict(row) for row in rows]


def get_document(conn: sqlite3.Connection, doc_id: str) -> dict | None:
    row = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
    return dict(row) if row else None


def delete_document_row(conn: sqlite3.Connection, doc_id: str) -> None:
    conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))


def create_session(conn: sqlite3.Connection, session_id: str, created_at: str, title: str | None = None) -> None:
    conn.execute(
        "INSERT INTO sessions (id, created_at, title) VALUES (?, ?, ?)",
        (session_id, created_at, title),
    )


def get_session(conn: sqlite3.Connection, session_id: str) -> dict | None:
    row = conn.execute("SELECT * FROM sessions WHERE id = ?", (session_id,)).fetchone()
    return dict(row) if row else None


def list_sessions(conn: sqlite3.Connection) -> list[dict]:
    rows = conn.execute("SELECT * FROM sessions ORDER BY created_at DESC").fetchall()
    return [dict(row) for row in rows]


def delete_session_row(conn: sqlite3.Connection, session_id: str) -> None:
    conn.execute("DELETE FROM sessions WHERE id = ?", (session_id,))


def add_message(
    conn: sqlite3.Connection,
    message_id: str,
    session_id: str,
    role: str,
    content: str,
    sources_json: str | None,
    created_at: str,
) -> None:
    conn.execute(
        "INSERT INTO messages (id, session_id, role, content, sources_json, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (message_id, session_id, role, content, sources_json, created_at),
    )


def get_messages(conn: sqlite3.Connection, session_id: str) -> list[dict]:
    rows = conn.execute(
        "SELECT * FROM messages WHERE session_id = ? ORDER BY created_at ASC",
        (session_id,),
    ).fetchall()
    return [dict(row) for row in rows]


def delete_messages_for_session(conn: sqlite3.Connection, session_id: str) -> None:
    conn.execute("DELETE FROM messages WHERE session_id = ?", (session_id,))
