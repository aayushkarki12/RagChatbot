from collections.abc import Generator

from openai import OpenAI

from config import settings

client = OpenAI(api_key=settings.openai_api_key)


def stream_answer(messages: list[dict]) -> Generator[str, None, None]:
    stream = client.chat.completions.create(
        model=settings.chat_model,
        messages=messages,
        temperature=0,
        stream=True,
    )

    for chunk in stream:
        delta = chunk.choices[0].delta.content
        if delta:
            yield delta
