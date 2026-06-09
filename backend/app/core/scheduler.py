"""Background scheduler — runs Agent 2 (Status Detection) periodically."""
from __future__ import annotations

import asyncio
import logging
import os

logger = logging.getLogger(__name__)

# How often to run the detection cycle (seconds). Default 1 hour.
# Set DETECTION_INTERVAL_SECONDS=60 in .env for rapid demo/testing.
DETECTION_INTERVAL = int(os.getenv("DETECTION_INTERVAL_SECONDS", str(60 * 60)))

_scheduler_task: asyncio.Task | None = None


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


def start_scheduler() -> None:
    """Start the background scheduler task. Call from FastAPI lifespan."""
    global _scheduler_task
    if _scheduler_task is None or _scheduler_task.done():
        _scheduler_task = asyncio.create_task(_detection_loop())
        logger.info("Scheduler task created")


def stop_scheduler() -> None:
    """Cancel the background task. Call on app shutdown."""
    global _scheduler_task
    if _scheduler_task and not _scheduler_task.done():
        _scheduler_task.cancel()
        logger.info("Scheduler task cancelled")
