// MongoDB MCP example: owner-scoped similar pending proposal evidence.
// This is a reviewer query example; production duplicate handling remains backend-owned.

db.getCollection("agent_proposals").find(
  {
    userId: "owner_demo",
    proposalType: "routine",
    status: { $in: ["pending", "shown"] },
    similarityHints: { $in: ["birthday", "child"] }
  },
  {
    _id: 0,
    id: 1,
    userId: 1,
    source: 1,
    visibility: 1,
    proposalType: 1,
    status: 1,
    title: 1,
    similarityHints: 1,
    redactionPolicyVersion: 1,
    updatedAt: 1
  }
).sort({ updatedAt: -1 }).limit(10);
