"""Background scheduler — runs Agent 2 (Status Detection) and Budget Agent periodically."""
from __future__ import annotations

import asyncio
import logging
import os

logger = logging.getLogger(__name__)

# Agent 2: status detection interval (default 1 hour)
DETECTION_INTERVAL = int(os.getenv("DETECTION_INTERVAL_SECONDS", str(60 * 60)))
# Budget Agent: check once per day
BUDGET_INTERVAL    = int(os.getenv("BUDGET_CHECK_INTERVAL_SECONDS", str(24 * 60 * 60)))

_scheduler_task: asyncio.Task | None = None
_budget_task:    asyncio.Task | None = None


async def _detection_loop() -> None:
    """Infinite loop: wait → run Agent 2 → repeat."""
    logger.info("Agent 2 scheduler started (interval=%ds)", DETECTION_INTERVAL)
    while True:
        await asyncio.sleep(DETECTION_INTERVAL)
        try:
            from app.services.status_detection import run_detection_cycle
            results = await run_detection_cycle()
            if results:
                logger.info("Agent 2: %d state transitions this cycle", len(results))
        except Exception as exc:
            logger.error("Agent 2 scheduler error: %s", exc, exc_info=True)


async def _budget_loop() -> None:
    """Infinite loop: wait → run Budget Agent → repeat."""
    logger.info("Budget Agent scheduler started (interval=%ds)", BUDGET_INTERVAL)
    while True:
        await asyncio.sleep(BUDGET_INTERVAL)
        try:
            from app.services.budget_agent import run_budget_check_all
            results = await run_budget_check_all()
            alerts = [r for r in results if r.get("status") not in ("ok", "no_alert", "suppressed")]
            if alerts:
                logger.info("Budget Agent: %d alerts sent", len(alerts))
        except Exception as exc:
            logger.error("Budget Agent scheduler error: %s", exc, exc_info=True)


def start_scheduler() -> None:
    """Start all background scheduler tasks. Call from FastAPI lifespan."""
    global _scheduler_task, _budget_task
    if _scheduler_task is None or _scheduler_task.done():
        _scheduler_task = asyncio.create_task(_detection_loop())
        logger.info("Agent 2 scheduler task created")
    if _budget_task is None or _budget_task.done():
        _budget_task = asyncio.create_task(_budget_loop())
        logger.info("Budget Agent scheduler task created")


def stop_scheduler() -> None:
    """Cancel all background tasks. Call on app shutdown."""
    global _scheduler_task, _budget_task
    for task in (_scheduler_task, _budget_task):
        if task and not task.done():
            task.cancel()
    logger.info("Scheduler tasks cancelled")
