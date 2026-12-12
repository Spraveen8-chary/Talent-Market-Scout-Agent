"""LLM setup: OpenRouter for both models, one repair attempt, then the fallback model (docs/06-LLM-DESIGN.md)."""

from langchain_core.exceptions import OutputParserException
from langchain_core.runnables import RunnableLambda
from langchain_openai import ChatOpenAI
from pydantic import ValidationError

from scout.config import Settings

OPENROUTER_URL = "https://openrouter.ai/api/v1"


def call_with_repair(runnable, messages):
    """Invoke once; if the output fails validation, show the model its errors and try once more."""
    try:
        return runnable.invoke(messages)
    except (ValidationError, OutputParserException) as e:
        retry = [*messages, ("human", f"Your last answer failed validation: {e}\nReturn the full object again.")]
        return runnable.invoke(retry)


def build_llms(settings: Settings):
    def chat(model: str) -> ChatOpenAI:
        return ChatOpenAI(
            model=model, base_url=OPENROUTER_URL, api_key=settings.openrouter_api_key,
            temperature=0, timeout=60, max_retries=2, max_tokens=4096,
        )  # fmt: skip

    main, backup = chat(settings.llm_model), chat(settings.fallback_model)

    def structured(schema):
        def with_repair(model):
            runnable = model.with_structured_output(schema)
            return RunnableLambda(lambda messages: call_with_repair(runnable, messages))

        return with_repair(main).with_fallbacks([with_repair(backup)])

    def fetch_llm_for(tool):
        return main.bind_tools([tool]).with_fallbacks([backup.bind_tools([tool])])

    return structured, fetch_llm_for
