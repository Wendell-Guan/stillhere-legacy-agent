// MongoDB MCP example: owner-scoped redacted memory evidence.
// Replace owner_demo only with a demo owner id, not a real private account id.

db.getCollection("memory_chunks").find(
  {
    userId: "owner_demo",
    visibility: { $in: ["reviewer_demo", "owner_private"] }
  },
  {
    _id: 0,
    id: 1,
    userId: 1,
    source: 1,
    visibility: 1,
    kind: 1,
    summary: 1,
    metadata: 1,
    redactionPolicyVersion: 1,
    createdAt: 1
  }
).sort({ createdAt: -1 }).limit(10);
