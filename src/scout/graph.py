"""StateGraph wiring (docs/03-STATE-MACHINE.md)."""

from functools import partial

from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.prebuilt import ToolNode

from scout import nodes
from scout.models import ScoutState


def build_graph(deps: nodes.Deps, checkpointer=None):
    g = StateGraph(ScoutState)
    g.add_node("intake", partial(nodes.intake, deps=deps))
    g.add_node("clarify", nodes.clarify)
    g.add_node("plan", partial(nodes.plan, deps=deps))
    g.add_node("fetch_agent", partial(nodes.fetch_agent, deps=deps))
    g.add_node("tools", ToolNode([deps.search_tool], handle_tool_errors=False))
    g.add_node("collect", nodes.collect)
    g.add_node("broaden", nodes.broaden)
    g.add_node("analyse_batch", partial(nodes.analyse_batch, deps=deps))
    g.add_node("aggregate", partial(nodes.aggregate, deps=deps))
    g.add_node("write_brief", partial(nodes.write_brief, deps=deps))

    g.add_edge(START, "intake")
    g.add_conditional_edges("intake", nodes.route_after_intake, ["clarify", "plan", "write_brief"])
    g.add_edge("clarify", "intake")
    g.add_edge("plan", "fetch_agent")
    g.add_conditional_edges("fetch_agent", nodes.route_after_fetch_agent, ["tools", "collect"])
    g.add_conditional_edges("tools", nodes.route_after_tools, ["fetch_agent", "collect"])
    g.add_conditional_edges("collect", nodes.route_after_collect, ["broaden", "analyse_batch", "write_brief"])
    g.add_edge("broaden", "fetch_agent")
    g.add_edge("analyse_batch", "aggregate")
    g.add_edge("aggregate", "write_brief")
    g.add_edge("write_brief", END)
    return g.compile(checkpointer=checkpointer or MemorySaver())
