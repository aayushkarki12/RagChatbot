from io import BytesIO

import pypdf


class UnsupportedFileType(Exception):
    pass


class EmptyDocumentError(Exception):
    pass


def extract_text(file_bytes: bytes, filename: str) -> str:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

    if ext == "txt":
        try:
            text = file_bytes.decode("utf-8")
        except UnicodeDecodeError:
            text = file_bytes.decode("utf-8", errors="replace")
    elif ext == "pdf":
        reader = pypdf.PdfReader(BytesIO(file_bytes))
        text = "\n".join(page.extract_text() or "" for page in reader.pages)
    else:
        raise UnsupportedFileType(f"Unsupported file type: .{ext}")

    if not text.strip():
        raise EmptyDocumentError("No extractable text found in document")

    return text
