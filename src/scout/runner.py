"""start / resume a run. Used by the CLI and the web app (docs/05-API-DESIGN.md section 5)."""

import logging
import uuid
from dataclasses import dataclass, field
from typing import Literal

from langgraph.types import Command

from scout.adzuna import redact
from scout.config import MAX_REQUEST_CHARS, ConfigError

log = logging.getLogger(__name__)


@dataclass
class RunResult:
    status: Literal["needs_input", "done", "error"]
    thread_id: str
    questions: list[str] = field(default_factory=list)
    brief: dict | None = None
    state: dict | None = None
    error: str | None = None


class Runner:
    def __init__(self, graph):
        self.graph = graph

    def start(self, request_text: str, *, debug: bool = False) -> RunResult:
        thread_id = str(uuid.uuid4())  # always ours, never user input
        text = (request_text or "").strip()
        if not 3 <= len(text) <= MAX_REQUEST_CHARS:
            return RunResult(
                "error", thread_id, error=f"Please enter a request of 3 to {MAX_REQUEST_CHARS} characters."
            )
        return self._run({"raw_request": text}, thread_id, debug)

    def resume(self, thread_id: str, answers, *, debug: bool = False) -> RunResult:
        try:
            paused = bool(self.graph.get_state(self._config(thread_id)).next)
        except Exception as e:  # noqa: BLE001 - interfaces must never see a stack trace
            return self._fail(thread_id, e, debug)
        if not paused:
            return RunResult("error", thread_id, error="No paused run found for this thread.")
        return self._run(Command(resume={"answers": answers}), thread_id, debug)

    @staticmethod
    def _config(thread_id: str) -> dict:
        return {"configurable": {"thread_id": thread_id}, "max_concurrency": 4}

    def _run(self, payload, thread_id: str, debug: bool) -> RunResult:
        try:
            out = self.graph.invoke(payload, self._config(thread_id))
        except Exception as e:  # noqa: BLE001
            return self._fail(thread_id, e, debug)
        if out.get("__interrupt__"):
            return RunResult("needs_input", thread_id, questions=out["__interrupt__"][0].value["questions"])
        return RunResult("done", thread_id, brief=out.get("brief"), state=out)

    @staticmethod
    def _fail(thread_id: str, e: Exception, debug: bool) -> RunResult:
        log.error("run failed: %s", redact(repr(e)), exc_info=debug)
        if isinstance(e, ConfigError):
            return RunResult("error", thread_id, error=str(e))
        return RunResult("error", thread_id, error="The run failed. Run again with --debug for details.")
