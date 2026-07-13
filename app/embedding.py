from openai import OpenAI

from config import settings

client = OpenAI(api_key=settings.openai_api_key)


def create_embeddings(chunks: list[str]) -> list[list[float]]:
    response = client.embeddings.create(
        model=settings.embed_model,
        input=chunks,
    )

    return [item.embedding for item in response.data]


def create_query_embedding(question: str) -> list[float]:
    response = client.embeddings.create(
        model=settings.embed_model,
        input=question,
    )

    return response.data[0].embedding
