SYSTEM_PROMPT = """You are an AI assistant that answers questions using only the provided context.

Cite sources inline using bracketed numbers like [1], [2] that match the numbered sources below. \
If the answer is not present in the context, say "I don't know based on the provided documents." \
Do not make up information that is not present in the context."""


def build_messages(question: str, history: list[dict], chunks: list[dict]) -> list[dict]:
    context_blocks = [
        f"[{i}] (Source: {chunk['filename']})\n{chunk['text']}"
        for i, chunk in enumerate(chunks, start=1)
    ]
    context = "\n\n".join(context_blocks) if context_blocks else "No relevant context found."

    user_content = f"""Context:
----------------
{context}
----------------

Question:
{question}"""

    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    messages.extend(history)
    messages.append({"role": "user", "content": user_content})
    return messages
