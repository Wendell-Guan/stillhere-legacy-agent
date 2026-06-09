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


def build_mongo_mcp():
    """Return a live McpToolset backed by the MongoDB MCP Server subprocess."""
    from google.adk.tools.mcp_tool.mcp_toolset import McpToolset, StdioConnectionParams

    s = get_settings()
    return McpToolset(
        connection_params=StdioConnectionParams(
            server_params={
                "command": "npx",
                "args": ["--yes", "mongodb-mcp-server"],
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
