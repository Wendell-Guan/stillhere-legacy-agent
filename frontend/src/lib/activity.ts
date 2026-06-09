const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000"
).replace(/\/$/, "");

export type ActivitySummary = {
  currentState: string;
  daysSinceLastActivity: number;
  lastCheckinAt: string | null;
  checkinCount30d: number;
  lastJournalAt: string | null;
  lastLoginAt: string | null;
  loginsLast7Days: number;
  appEventsLast7Days: number;
  lastEventType: string;
  hasRecentGoogleSignals: boolean;
};

export async function fetchActivitySummary(): Promise<ActivitySummary> {
  const headers = new Headers();

  if (typeof window !== "undefined") {
    const token = sessionStorage.getItem("firebase_id_token");
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  let response = await fetch(`${API_BASE_URL}/api/activity/summary`, { headers });

  // If 401, try to force-refresh the Firebase token once and retry
  if (response.status === 401 && typeof window !== "undefined") {
    try {
      const { auth } = await import("@/lib/firebase");
      const freshToken = await auth?.currentUser?.getIdToken(true);
      if (freshToken) {
        sessionStorage.setItem("firebase_id_token", freshToken);
        headers.set("Authorization", `Bearer ${freshToken}`);
        response = await fetch(`${API_BASE_URL}/api/activity/summary`, { headers });
      }
    } catch {
      // refresh failed — fall through to error handling
    }
  }

  if (!response.ok) {
    throw new Error(`Activity summary fetch failed: ${response.status}`);
  }

  return response.json() as Promise<ActivitySummary>;
}
