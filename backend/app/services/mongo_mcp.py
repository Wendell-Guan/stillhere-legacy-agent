"""Shared MongoDB MCP Server toolset factory.

Every Gemini-powered agent in StillHere that needs to read or reason about
MongoDB data should use this module instead of direct motor queries, so that
the official MongoDB MCP Server (npm: mongodb-mcp-server) is the data layer
exposed to the AI model.

Usage — async context manager (preferred):
    async with mongo_mcp() as mcp:
        agent = LlmAgent(name="...", tools=[mcp, ...], ...)
        ...

Usage — manual (when you need the toolset outside a with-block):
    mcp = build_mongo_mcp()
    try:
        agent = LlmAgent(..., tools=[mcp])
        ...
    finally:
        await mcp.close()
"""
from __future__ import annotations

import os
from contextlib import asynccontextmanager
from typing import AsyncIterator

from app.core.config import get_settings


def _resolve_server_command() -> tuple[str, list[str]]:
    """Resolve how to launch the MongoDB MCP server.

    npx's cache is unreliable on Windows — repeated spawns can ship a partially
    extracted package (missing devtools-proxy-support / regexp.escape modules)
    that fails to start. Prefer a stable GLOBAL install invoked via `node`
    against a fixed path; fall back to a pinned npx spawn only if it's absent.

    Override with MONGODB_MCP_SERVER_JS to point at a specific dist/index.js.
    """
    override = os.environ.get("MONGODB_MCP_SERVER_JS")
    candidates = []
    if override:
        candidates.append(override)
    appdata = os.environ.get("APPDATA")
    if appdata:
        candidates.append(
            os.path.join(appdata, "npm", "node_modules", "mongodb-mcp-server", "dist", "index.js")
        )
    for entry in candidates:
        if entry and os.path.isfile(entry):
            return "node", [entry]
    # Fallback: pinned npx spawn (subject to npx-cache flakiness).
    return "npx", ["--yes", "mongodb-mcp-server@1.12.0"]


def build_mongo_mcp():
    """Return a live McpToolset backed by the MongoDB MCP Server subprocess."""
    from google.adk.tools.mcp_tool.mcp_toolset import McpToolset, StdioConnectionParams

    s = get_settings()
    command, args = _resolve_server_command()
    return McpToolset(
        connection_params=StdioConnectionParams(
            server_params={
                "command": command,
                "args": args,
                "env": {
                    **os.environ,
                    "MDB_MCP_CONNECTION_STRING": s.mongodb_uri,
                    "MDB_MCP_DATABASE":          s.mongodb_db,
                },
            }
        )
    )


@asynccontextmanager
async def mongo_mcp() -> AsyncIterator:
    """Async context manager — creates and auto-closes the MCP toolset."""
    toolset = build_mongo_mcp()
    try:
        yield toolset
    finally:
        try:
            await toolset.close()
        except Exception:
            pass
