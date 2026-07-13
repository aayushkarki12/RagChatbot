import json
from collections.abc import Callable, Generator

import tiktoken

import vector_store
from config import settings
from embedding import create_query_embedding
from llm import stream_answer
from prompts import build_messages

_encoding = tiktoken.get_encoding("cl100k_base")


def trim_history(history: list[dict], max_tokens: int) -> list[dict]:
    trimmed: list[dict] = []
    total = 0

    for message in reversed(history):
        tokens = len(_encoding.encode(message["content"]))
        if total + tokens > max_tokens:
            break
        trimmed.append(message)
        total += tokens

    trimmed.reverse()
    return trimmed


def retrieve_chunks(question: str, document_ids: list[str] | None = None) -> list[dict]:
    query_embedding = create_query_embedding(question)
    results = vector_store.query(query_embedding, k=settings.top_k, document_ids=document_ids)

    documents = results["documents"][0] if results["documents"] else []
    metadatas = results["metadatas"][0] if results["metadatas"] else []

    return [
        {
            "text": text,
            "document_id": meta["document_id"],
            "filename": meta["filename"],
            "chunk_index": meta["chunk_index"],
        }
        for text, meta in zip(documents, metadatas)
    ]


def build_sources(chunks: list[dict]) -> list[dict]:
    return [
        {
            "index": i,
            "document_id": chunk["document_id"],
            "filename": chunk["filename"],
            "chunk_index": chunk["chunk_index"],
            "snippet": chunk["text"][:200],
        }
        for i, chunk in enumerate(chunks, start=1)
    ]


def stream_chat_response(
    question: str,
    history: list[dict] | None = None,
    document_ids: list[str] | None = None,
    on_complete: Callable[[str, list[dict]], None] | None = None,
) -> Generator[str, None, None]:
    chunks = retrieve_chunks(question, document_ids)
    messages = build_messages(question, history or [], chunks)
    sources = build_sources(chunks)

    full_answer: list[str] = []
    try:
        for token in stream_answer(messages):
            full_answer.append(token)
            yield json.dumps({"type": "token", "content": token}) + "\n"
    except Exception as e:
        yield json.dumps({"type": "error", "message": str(e)}) + "\n"
        return
    finally:
        if on_complete:
            on_complete("".join(full_answer), sources)

    yield json.dumps({"type": "sources", "sources": sources}) + "\n"
    yield json.dumps({"type": "done"}) + "\n"
