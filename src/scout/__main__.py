"""Command line: python -m scout "Data Analyst, Bangalore" (docs/05-API-DESIGN.md section 6)."""

import argparse
import logging
import sys

from langgraph.checkpoint.memory import MemorySaver

from scout.adzuna import AdzunaClient, make_search_tool
from scout.config import ConfigError, load_settings
from scout.graph import build_graph
from scout.llm import build_llms
from scout.nodes import Deps
from scout.runner import Runner


def build_runner() -> Runner:
    settings = load_settings()
    structured, fetch_llm_for = build_llms(settings)
    tool = make_search_tool(AdzunaClient(settings.adzuna_app_id, settings.adzuna_app_key.get_secret_value()))
    fetch = fetch_llm_for(tool)
    deps = Deps(structured=structured, fetch_llm=fetch.invoke, search_tool=tool)
    logging.basicConfig(level=settings.log_level)
    for noisy in ("httpx", "httpcore"):  # their INFO lines contain request URLs with keys
        logging.getLogger(noisy).setLevel(logging.WARNING)
    return Runner(build_graph(deps, MemorySaver()))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="scout", description="Write a hiring market brief.")
    parser.add_argument("request", help='e.g. "Data Analyst, Bangalore"')
    parser.add_argument("--debug", action="store_true")
    args = parser.parse_args(argv)
    try:
        runner = build_runner()
    except ConfigError as e:
        print(e, file=sys.stderr)
        return 2
    try:
        result = runner.start(args.request, debug=args.debug)
        while result.status == "needs_input":
            answers = [input(f"{q}\n> ") for q in result.questions]
            result = runner.resume(result.thread_id, answers, debug=args.debug)
    except (KeyboardInterrupt, EOFError):
        print("\nCancelled.")
        return 130
    if result.status == "error":
        print(result.error, file=sys.stderr)
        return 2 if "keys were rejected" in result.error else 1
    print(result.brief)
    return 0


if __name__ == "__main__":
    sys.exit(main())
