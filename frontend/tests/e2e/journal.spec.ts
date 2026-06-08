import { expect, test, type Route } from "@playwright/test";

const journalEntry = {
  id: "journal_1",
  status: "review_ready",
  title: "Birthday reminder",
  paragraphs: [
    {
      id: "p1",
      text: "Remember to call Taylor on her birthday.",
    },
  ],
  annotations: [
    {
      id: "ann_routine",
      type: "routine",
      label: "birthday call",
      range: { paragraphId: "p1", start: 12, end: 39 },
      status: "pending_review",
      proposalId: "proposal_routine",
    },
  ],
  source: {
    inputType: "voice",
    sttProvider: "fake-stt",
    sttModel: "fake",
    processingModel: "fake-ai",
    promptVersion: "phase04.test",
    redactionPolicyVersion: "redaction.v1",
    rawTranscriptStored: false,
  },
  proposalIds: ["proposal_routine"],
  createdAt: "2026-06-08T13:00:00Z",
  updatedAt: "2026-06-08T13:00:00Z",
  savedAt: null,
};

const routineProposal = {
  id: "proposal_routine",
  userId: "owner_a",
  source: "voice_journal",
  visibility: "owner_private",
  proposalType: "routine",
  title: "Annual birthday call",
  reviewPayload: {
    routine: {
      id: "routine_proposal_routine",
      title: "Annual birthday call",
      recipient: "Taylor",
      recipientContactId: "contact_taylor",
      frequency: "Annual",
      dateRule: "Taylor's birthday",
      channel: "Voice Call",
      actionMessage: "Tell Taylor I am proud of them.",
      useVoiceClone: false,
      status: "Draft",
    },
  },
  confidence: 0.86,
  status: "pending",
  sourceRecordId: "journal_1",
  sourceAnnotationId: "ann_routine",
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

      stop() {
        this.state = "inactive";
        const data = new Blob(["fake-audio"], { type: "audio/webm" });
        this.ondataavailable?.({ data } as BlobEvent);
        this.onstop?.();
      }
    }

    Object.defineProperty(window, "MediaRecorder", {
      configurable: true,
      value: MockMediaRecorder,
    });
  });
});

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
};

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

test("records completed audio with bearer multipart upload and save gate", async ({ page }) => {
  let sawMultipart = false;
  let sawSave = false;

  await page.route("**/api/journal/entries/process", async (route) => {
    if (await fulfillOptions(route)) {
      return;
    }
    const request = route.request();
    expect(request.headers().authorization).toBe("Bearer test-token");
    expect(request.headers()["content-type"]).toContain("multipart/form-data");
    expect(request.postData() ?? "").not.toContain("userId");
    sawMultipart = true;
    await fulfillJson(route, { ok: true, userId: "owner_a", entry: journalEntry });
  });
  await page.route("**/api/agent/proposals", async (route) => {
    if (await fulfillOptions(route)) {
      return;
    }
    await fulfillJson(route, { userId: "owner_a", proposals: [routineProposal] });
  });
  await page.route("**/api/agent/proposals/proposal_routine/review", async (route) => {
    if (await fulfillOptions(route)) {
      return;
    }
    await fulfillJson(route, {
        ok: true,
        userId: "owner_a",
        proposalId: "proposal_routine",
        status: "confirmed",
        warnings: [],
        setupCollection: "routines",
        setupRecordId: "routine_proposal_routine",
        proposal: { ...routineProposal, status: "confirmed" },
    });
  });
  await page.route("**/api/journal/entries/journal_1/save", async (route) => {
    if (await fulfillOptions(route)) {
      return;
    }
    sawSave = true;
    await fulfillJson(route, {
        ok: true,
        userId: "owner_a",
        entry: { ...journalEntry, status: "saved", savedAt: "2026-06-08T13:05:00Z" },
    });
  });

  await page.goto("/journal/new");
  await page.evaluate(() => {
    window.sessionStorage.setItem("firebase_id_token", "test-token");
    window.sessionStorage.setItem("firebase_uid", "owner_a");
  });
  await page.getByRole("button", { name: "Start recording" }).click();
  await page.evaluate(() => {
    window.sessionStorage.setItem("firebase_id_token", "test-token");
    window.sessionStorage.setItem("firebase_uid", "owner_a");
  });
  await page.getByRole("button", { name: "Stop recording" }).click();

  await expect(page.getByRole("heading", { name: "Review your draft" })).toBeVisible();
  expect(sawMultipart).toBe(true);
  await expect(page.getByRole("button", { name: "Save journal entry" })).toBeDisabled();

  await page.getByRole("button", { name: "call Taylor on her birthday" }).click();
  const dialog = page.getByRole("dialog", { name: "Review suggestion" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Title")).toHaveValue("Annual birthday call");
  await expect(dialog.getByLabel("Recipient", { exact: true })).toHaveValue("Taylor");
  await expect(dialog.getByLabel("Recipient contact ID")).toHaveValue("contact_taylor");
  await expect(dialog.getByLabel("Frequency")).toHaveValue("Annual");
  await expect(dialog.getByLabel("Date rule")).toHaveValue("Taylor's birthday");
  await expect(dialog.getByLabel("Channel")).toHaveValue("Voice Call");
  await expect(dialog.getByLabel("Status")).toHaveValue("Draft");
  await expect(dialog.getByLabel("Action message")).toHaveValue(
    "Tell Taylor I am proud of them.",
  );
  await dialog.getByRole("button", { name: "Confirm" }).click();

  await expect(page.getByRole("button", { name: "Save journal entry" })).toBeEnabled();
  await page.getByRole("button", { name: "Save journal entry" }).click();
  expect(sawSave).toBe(true);
});

test("lists backend entries, shows empty state, and confirms delete", async ({ page }) => {
  let deleteCalled = false;
  await page.route("**/api/journal/entries", async (route) => {
    if (await fulfillOptions(route)) {
      return;
    }
    if (route.request().method() === "GET") {
      await fulfillJson(route, {
          userId: "owner_a",
          entries: [
            {
              id: "journal_saved",
              status: "saved",
              title: "Reviewed note",
              excerpt: "A polished backend draft excerpt.",
              annotationCount: 1,
              proposalCount: 0,
              createdAt: "2026-06-08T13:00:00Z",
              updatedAt: "2026-06-08T13:00:00Z",
              savedAt: "2026-06-08T13:05:00Z",
            },
          ],
      });
    }
  });
  await page.route("**/api/journal/entries/journal_saved", async (route) => {
    if (await fulfillOptions(route)) {
      return;
    }
    deleteCalled = true;
    await fulfillJson(route, {
        ok: true,
        userId: "owner_a",
        journalEntryId: "journal_saved",
        deleted: true,
    });
  });

  await page.goto("/journal");
  await expect(page.getByText("Reviewed note")).toBeVisible();
  await expect(page.getByText("A polished backend draft excerpt.")).toBeVisible();
  await expect(page.getByText(/Emma|Daniel|David|Seattle|demo_user/i)).toHaveCount(0);

  await page.getByRole("button", { name: "Delete Reviewed note" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete entry" });
  await expect(dialog).toContainText(
    "This will permanently delete this journal entry and its associated audio.",
  );
  await dialog.getByRole("button", { name: "Delete" }).click();
  expect(deleteCalled).toBe(true);
});
