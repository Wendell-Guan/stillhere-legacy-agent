# Debug: Journal Recording Returns 503 After Processing

## Symptom

Journal recording uploads, waits during processing, then returns 503 with:

`StillHere could not process your audio. Please check your connection and try again.`

## Evidence

- Latest `journal_entries` document failed with `failureCode=empty_transcript`.
- Previous configuration failure had already been resolved; current request reached STT and returned without a raised Google exception.
- Google Speech-to-Text v2 batch inline output is read from:
  `response.results[audio_uri].transcript.results[*].alternatives[0].transcript`.

## Root Cause

`GoogleSpeechToTextProvider._extract_inline_text` parsed an older/non-matching `inline_result` shape and missed the official v2 inline `file_result.transcript.results` structure. Real STT responses could contain transcript results while the app parsed them as empty.

## Fix

- Parse `file_result.transcript.results[*].alternatives[*].transcript`.
- Keep the prior fallback shape for compatibility.
- Add a regression test for the official batch inline response shape.

## Follow-up Finding

After the STT parser fix, a real ADK/Gemini smoke test failed at Vertex with
`gemini-3.5-flash` in `us-central1`: the publisher model was not found for that
location. A model matrix run with `GOOGLE_CLOUD_LOCATION=global` succeeded for
`gemini-3-flash-preview`, `gemini-3.5-flash`, and `gemini-3.1-flash-lite`.

The runtime should use `GOOGLE_CLOUD_LOCATION=global` and
`JOURNAL_AI_MODEL=gemini-3-flash-preview` to match the requested Gemini 3 Flash
model while keeping ADK on Vertex.

## Follow-up Finding 2

After microphone input was fixed, Journal processing reached Gemini and failed
with `failureCode=runtimeerror`. Real Gemini smoke tests showed two validator
false positives:

- Short faithful journal drafts can be identical to the owner sentence; this is
  legitimate Journal content and should not be rejected as raw transcript
  persistence.
- Gemini sometimes returns annotation spans with slightly wrong `start`/`end`
  offsets even when the `quote` text is present in the paragraph.

The backend now accepts faithful short drafts, continues to reject the explicit
raw transcript canary, repairs annotation spans when the quote can be found, and
drops unrepairable annotations/proposals instead of failing the whole recording.
