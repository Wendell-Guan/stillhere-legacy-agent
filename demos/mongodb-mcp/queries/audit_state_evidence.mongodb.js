// MongoDB MCP example: state-only audit evidence for proposal review.
// Audit logs are not vectorized and should not contain raw transcript or private payload values.

db.getCollection("audit_logs").find(
  {
    userId: "owner_demo",
    action: {
      $in: [
        "agent.proposal.created",
        "agent.proposal.shown",
        "agent.proposal.confirmed",
        "agent.proposal.edit_confirmed",
        "agent.proposal.ignored",
        "agent.proposal.validation_failed",
        "agent.proposal.setup_written"
      ]
    }
  },
  {
    _id: 0,
    userId: 1,
    actorType: 1,
    action: 1,
    result: 1,
    requestId: 1,
    payloadSummary: 1,
    createdAt: 1
  }
).sort({ createdAt: -1 }).limit(20);
