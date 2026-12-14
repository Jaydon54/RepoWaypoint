import os
import logging

from time import perf_counter
from dataclasses import dataclass

# using openai Python SDK but directing to our own vLLM server, not using an openai model
from openai import (
    OpenAI,
    APIConnectionError,
    APITimeoutError,
    APIStatusError,
)


logger = logging.getLogger(__name__)

DEFAULT_MODEL = "HuggingFaceTB/SmolLM2-135M-Instruct"


class InferenceError(Exception):
    pass

@dataclass
class InferenceResult:
    text: str
    model: str
    elapsed_seconds: float
    prompt_tokens: int
    completion_tokens: int
    total_tokens: int
    finish_reason: str

    @property
    def effective_tokens_per_second(self) -> float:
        if self.elapsed_seconds <= 0:
            return 0.0

        return round(
            self.completion_tokens / self.elapsed_seconds,
            2
        )

def create_client() -> OpenAI:
    base_url = os.getenv("VLLM_BASE_URL", "").strip()
    api_key = os.getenv("VLLM_API_KEY", "").strip()

    if not base_url:
        raise InferenceError(
            "VLLM_BASE_URL is not configured."
        )

    if not api_key:
        raise InferenceError(
            "VLLM_API_KEY is not configured."
        )

    timeout = float(
        os.getenv("VLLM_TIMEOUT_SECONDS", "120")
    )

    return OpenAI(
        base_url=base_url,
        api_key=api_key,
        timeout=timeout,
        max_retries=0, # to avoid slow inference reqs being automatically repeated & consuming additional cpu time
    )

# MAIN function of the service
def generate_text(
    prompt: str,
    max_tokens: int | None = None,
    temperature: float | None = None,
) -> InferenceResult:

    if not prompt.strip():
        raise InferenceError(
            "Prompt cannot be empty."
        )

    model = os.getenv(
        "VLLM_MODEL", DEFAULT_MODEL
    ) or DEFAULT_MODEL

    if max_tokens is None:
        max_tokens = int(
            os.getenv("VLLM_MAX_TOKENS", "150")
        )

    if temperature is None:
        temperature = float(
            os.getenv("VLLM_TEMPERATURE", "0.2")
        )

    if not 1 <= max_tokens <= 512:
        raise InferenceError(
            "Output token limit must be between 1 and 512."
        )

    if not 0 <= temperature <= 2:
        raise InferenceError(
            "Temperature must be between 0 and 2."
        )

    try:
        with create_client() as client:
            start = perf_counter()

            response = client.chat.completions.create(
                model=model,
                messages=[
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                max_tokens=max_tokens,
                temperature=temperature,
                stream=False,
                extra_body={
                    "repetition_penalty": 1.15,
                },
            )

            elapsed = perf_counter() - start

    except APITimeoutError as exc:
        raise InferenceError(
            "The model request timed out."
        ) from exc

    except APIConnectionError as exc:
        raise InferenceError(
            "Unable to connect to the model server."
        ) from exc

    except APIStatusError as exc:
        logger.warning(
            "Model server returned HTTP %s",
            exc.status_code
        )

        raise InferenceError(
            f"Model server returned HTTP {exc.status_code}."
        ) from exc

    if not response.choices:
        raise InferenceError(
            "Model returned no response."
        )

    choice = response.choices[0]
    text = (choice.message.content or "").strip()

    if not text:
        raise InferenceError(
            "Model returned empty content."
        )

    usage = response.usage

    result = InferenceResult(
        text=text,
        model=response.model or model,
        elapsed_seconds=round(elapsed, 3),
        prompt_tokens=usage.prompt_tokens if usage else 0,
        completion_tokens=(
            usage.completion_tokens if usage else 0
        ),
        total_tokens=usage.total_tokens if usage else 0,
        finish_reason=choice.finish_reason or "unknown",
    )

    logger.info(
        "Inference completed: model=%s duration=%.3fs "
        "prompt_tokens=%d completion_tokens=%d "
        "finish_reason=%s",
        result.model,
        result.elapsed_seconds,
        result.prompt_tokens,
        result.completion_tokens,
        result.finish_reason,
    )

    return result