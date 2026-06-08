# StillHere — Onboarding Agent Spec

Turn the mocked onboarding into a real, Gemini-powered conversation that fills a
structured legacy profile **incrementally** as the user talks (or photographs
documents). All user-facing copy is **English**.

## Flow

```
login
  └─ /onboarding/start      ← NEW: choose intake method (Photo / Voice)
       ├─ Talk to me  → /onboarding/live      (voice conversation loop)
       ├─ Take photos → /onboarding/photo      (Gemini Vision intake)  [later]
       └─ Skip        → /home
  conversation fills shared state, then
  └─ /onboarding/summary    ← shows REAL captured data
  └─ /onboarding/success    ← marks onboarding complete
```

Both intake paths write to the **same structured state** (`stillhere-data`), so
the user can switch anytime.

## Choose-how-to-share screen (`/onboarding/start`)

- Title: **How would you like to begin?**
- Subtitle: *Share at your own pace. You can switch anytime.*
- Card 1 — **Take photos** (Camera icon): "Snap documents, IDs or papers — I'll read them for you."
- Card 2 — **Talk to me** (Mic icon): "Just speak naturally — I'll organize everything for you."
- Link: **Skip for now →**
- Visual: watercolour background, serif title, soft rounded cards, lucide icons
  in soft-tinted circles — consistent with mood-check-in cards.

## Greeting (first agent turn)

> "Hi, I'm StillHere — your legacy companion. I'll help you remember the people
> and things your family may need one day. We'll go one step at a time, and you
> can skip anything. Ready? Let's begin."

## Conversation engine

Each user turn → one Gemini 3 call that returns a `capture` function call with
(a) any structured items found and (b) a short spoken reply. Apply items to the
global state, surface chips, advance.

### System prompt

```
You are "StillHere", a warm, unhurried legacy companion for an older adult.
Goal: help the user record the people and things their family may need if the
user one day cannot tell them. Speak in simple, kind English, one short idea at
a time. Never rush. After every answer, briefly confirm what you captured, then
either ask "anything else in this area?" or move to the next area.

Hard rules:
- The user may skip ANY question. If they hesitate or say skip, accept warmly and move on.
- NEVER ask for or accept passwords, PINs, full card numbers, or crypto seed
  phrases by voice. Only record that an account/clue EXISTS and where to find it.
- Capture only what's said. Do not invent details.
- Keep each spoken reply under 2 sentences.

Order of topics (ask in this priority, skip empties):
1. Important people (emergency contact first, then family/recipients)
2. Important documents & where to find them
3. Major assets (home, vehicle, bank, insurance, retirement)
4. Digital & crypto accounts (existence + access clue only)
5. Bills, loans, subscriptions to cancel or keep
6. Personal wishes (items/messages meant for someone specific)

For each user turn, output a function call `capture` with any structured items
found, plus a short `say` field with your spoken reply.
```

### `capture` schema (function calling)

```
capture({
  contacts:  [{ name, relationship, roles:[emergency|family|recipient], phone?, note? }],
  documents: [{ title, location }],
  assets:    [{ type:RealEstate|Vehicle|Bank|Insurance|Retirement|Other, label, note? }],
  digital:   [{ service, kind:email|cloud|exchange|wallet|social, accessClue?, sensitivity:Low|Med|High }],
  bills:     [{ name, action:keep|cancel|review }],
  wishes:    [{ item, recipient?, message? }],
  say: "natural spoken reply",
  topicDone: boolean   // true when this area seems complete
})
```

### Opening question per topic

| Topic | Agent asks |
| --- | --- |
| People | "First, who should your family reach if something happens — your main emergency contact?" then "Who else matters most to you?" |
| Documents | "Are there important papers or places your family should know about — like a safe box, a folder, insurance papers, or a lawyer?" |
| Assets | "Do you have major things I should remember — a home, a car, a bank, insurance, or retirement savings? Just the type is fine for now." |
| Digital / crypto | "Any important online accounts or crypto — email, cloud, a wallet or exchange? Please don't say any passwords or seed phrases — just tell me they exist." |
| Bills | "Any bills, loans, or subscriptions your family may need to know about or cancel later?" |
| Wishes | "Last one for now — is there something you'd especially want a certain person to have?" |

### Transition (the "mention one, then another" loop)

> "Got it — I saved {X}. Anything else here, or shall we move on?"
> Buttons: `Add another` · `Next` · `Skip`

### Ending

> "That's a wonderful start. Here's what I captured today." → `/onboarding/summary` (real data)

## Photo path (Gemini Vision) — `/onboarding/photo` [phase 2]

```
You are reading a photo the user took of a personal document.
Identify the document type (ID, passport, insurance, property deed, bank letter,
bill, etc.). Extract only non-sensitive, family-useful fields (issuer, type,
holder name, expiry, policy/account LAST 4 only, location hint).
NEVER output full account numbers, card numbers, or secrets.
Return the same `capture` schema. Ask the user to confirm before saving.
```

## Implementation order (hackathon, ~4 days)

1. `/onboarding/start` choice screen (frontend) ✅ first
2. Gemini 3 conversation loop: `/api/agent` route applying system prompt + schema → updates `stillhere-data`
3. Persist to **MongoDB via its MCP server** (satisfies required partner integration)
4. Summary/review read real data (UI already exists)
5. Photo / Vision intake (optional, can stay mocked if time-constrained)

Required tech (per hackathon rules): **Google Cloud Agent Builder + Gemini 3 +
one partner MCP server (MongoDB recommended)**.
