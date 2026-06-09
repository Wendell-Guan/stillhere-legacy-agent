import { expect, test, type Page, type Route } from "@playwright/test";

type ProposalResolution = "new" | "match" | "ambiguous";

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.sessionStorage.setItem("firebase_id_token", "test-token");
    window.sessionStorage.setItem("firebase_uid", "owner_a");

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => new MediaStream(),
      },
    });

    class MockMediaRecorder extends EventTarget {
      static isTypeSupported() {
        return true;
      }

      mimeType = "audio/webm;codecs=opus";
      ondataavailable: ((event: BlobEvent) => void) | null = null;
      onstop: (() => void) | null = null;
      state = "inactive";

      start() {
        this.state = "recording";
      }

      requestData() {
        const data = new Blob(["fake-audio"], { type: "audio/webm" });
        this.ondataavailable?.({ data } as BlobEvent);
      }

      stop() {
        this.state = "inactive";
        this.onstop?.();
      }
    }

    Object.defineProperty(window, "MediaRecorder", {
      configurable: true,
      value: MockMediaRecorder,
    });
  });
});

async function fulfillOptions(route: Route) {
  if (route.request().method() !== "OPTIONS") {
    return false;
  }
  await route.fulfill({ status: 204, headers: corsHeaders });
  return true;
}

async function fulfillJson(route: Route, body: unknown) {
  await route.fulfill({
    contentType: "application/json",
    headers: corsHeaders,
    body: JSON.stringify(body),
  });
}

function journalFixture(resolution: ProposalResolution, idSuffix: string = resolution) {
  const phrase = "Mary";
  const text = `Remember ${phrase} about the safe this week.`;
  const start = text.indexOf(phrase);
  const proposalId = `proposal_${idSuffix}`;
  const annotationId = `annotation_${idSuffix}`;

  const entry = {
    id: `journal_${idSuffix}`,
    status: "review_ready",
    title: "Safe reminder",
    paragraphs: [{ id: "p1", text }],
    annotations: [
      {
        id: annotationId,
        type: "contact",
        label: phrase,
        range: { paragraphId: "p1", start, end: start + phrase.length },
        status: "pending_review",
        proposalId,
      },
    ],
    source: {
      inputType: "voice",
      sttProvider: "fake-stt",
      sttModel: "fake",
      processingModel: "fake-ai",
      promptVersion: "phase06.test",
      redactionPolicyVersion: "redaction.v1",
      rawTranscriptStored: false,
    },
    proposalIds: [proposalId],
    createdAt: "2026-06-09T13:00:00Z",
    updatedAt: "2026-06-09T13:00:00Z",
    savedAt: null,
  };

  const proposal = {
    id: proposalId,
    userId: "owner_a",
    source: "voice_journal",
    visibility: "owner_private",
    proposalType: "contact",
    title: "Mary Johnson",
    reviewPayload: {
      contact: {
        id: `contact_${idSuffix}`,
        name: "Mary Johnson",
        relationship: "sister",
        note: "Mentioned in a journal entry.",
        phone: "",
        email: "",
        whatsapp: "",
        roles: ["family_member"],
        verified: false,
      },
    },
    confidence: resolution === "match" ? 0.93 : 0.61,
    resolution,
    matchedRecordId: resolution === "match" ? "contact_mary" : null,
    candidateIds: resolution === "ambiguous" ? ["contact_mary", "contact_maria"] : [],
    status: "pending",
    sourceRecordId: entry.id,
    sourceAnnotationId: annotationId,
  };

  return { ok: true, userId: "owner_a", entry, proposals: [proposal] };
}

async function mockJournalProcess(page: Page, response: unknown) {
  await page.route("**/api/journal/entries/process", async (route) => {
    if (await fulfillOptions(route)) {
      return;
    }
    await fulfillJson(route, response);
  });
}

async function recordJournalDraft(page: Page) {
  await page.goto("/journal/new");
  await page.getByRole("button", { name: "Start recording" }).click();
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(page.getByRole("heading", { name: "Review your draft" })).toBeVisible();
}

test("auto-opens review panel for ambiguous proposals while save stays enabled", async ({ page }) => {
  await mockJournalProcess(page, journalFixture("ambiguous"));

  await recordJournalDraft(page);

  await expect(page.getByTestId("journal-review-panel")).toBeVisible();
  await expect(page.getByTestId("journal-candidate-picker")).toBeVisible();
  await expect(page.getByTestId("journal-save-button")).toBeEnabled();
});

test("does not auto-open review panel for confident matches while save stays enabled", async ({ page }) => {
  await mockJournalProcess(page, journalFixture("match"));

  await recordJournalDraft(page);

  await expect(page.getByTestId("journal-review-panel")).toHaveCount(0);
  await expect(page.getByTestId("journal-save-button")).toBeEnabled();

  await page.getByRole("button", { name: "Mary" }).click();
  await expect(page.getByRole("dialog", { name: "Review suggestion" })).toBeVisible();
});

test("save is never disabled in review-ready cases", async ({ page }) => {
  let processResponse = journalFixture("new", "new_case");
  await page.route("**/api/journal/entries/process", async (route) => {
    if (await fulfillOptions(route)) {
      return;
    }
    await fulfillJson(route, processResponse);
  });

  for (const resolution of ["new", "ambiguous", "match"] as const) {
    processResponse = journalFixture(resolution, `${resolution}_enabled`);
    await recordJournalDraft(page);
    await expect(page.getByTestId("journal-save-button")).not.toBeDisabled();
  }
});
