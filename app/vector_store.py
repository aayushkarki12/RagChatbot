import chromadb

from config import settings

client = chromadb.PersistentClient(path=str(settings.chroma_dir))

collection = client.get_or_create_collection(name="documents")


def add_document_chunks(
    document_id: str, filename: str, chunks: list[dict], embeddings: list[list[float]]
):
    ids = [f"{document_id}_{c['chunk_index']}" for c in chunks]
    documents = [c["text"] for c in chunks]
    metadatas = [
        {
            "document_id": document_id,
            "filename": filename,
            "chunk_index": c["chunk_index"],
        }
        for c in chunks
    ]

    collection.add(
        ids=ids,
        documents=documents,
        embeddings=embeddings,
        metadatas=metadatas,
    )


def delete_document(document_id: str):
    collection.delete(where={"document_id": document_id})


def query(query_embedding: list[float], k: int = 4, document_ids: list[str] | None = None):
    where = {"document_id": {"$in": document_ids}} if document_ids else None

    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=k,
        where=where,
    )

    return results
