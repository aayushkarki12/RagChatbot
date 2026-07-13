from langchain_text_splitters import RecursiveCharacterTextSplitter

from config import settings


def split_text(text: str, document_id: str, filename: str) -> list[dict]:
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=settings.chunk_size,
        chunk_overlap=settings.chunk_overlap,
        length_function=len,
    )

    texts = splitter.split_text(text)

    return [
        {
            "text": chunk,
            "chunk_index": i,
            "document_id": document_id,
            "filename": filename,
        }
        for i, chunk in enumerate(texts)
    ]
