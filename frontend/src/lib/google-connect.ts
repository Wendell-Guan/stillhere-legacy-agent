import { GoogleAuthProvider, getAuth, signInWithPopup } from "firebase/auth";
import { apiRequest } from "./stillhere-data";

const SCOPES = [
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/fitness.activity.read",
  "https://www.googleapis.com/auth/gmail.metadata",
  "https://www.googleapis.com/auth/drive.metadata.readonly",
  "https://www.googleapis.com/auth/photoslibrary.readonly",
];

export type GoogleSourceRow = {
  source: string;
  label: string;
  connected: boolean;
  lastSyncAt: string | null;
  summary: string;
};

export async function fetchGoogleSources(): Promise<GoogleSourceRow[]> {
  const res = await apiRequest<{ sources: GoogleSourceRow[] }>("/api/google/sources");
  return res.sources;
}

export async function connectAndSyncGoogle(): Promise<{ synced: string[]; failed: string[] }> {
  const auth = getAuth();
  const provider = new GoogleAuthProvider();

  for (const scope of SCOPES) {
    provider.addScope(scope);
  }

  // Request popup — Firebase will ask user to grant the extra scopes
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;

  if (!accessToken) {
    throw new Error("Google access token not received");
  }

  return apiRequest<{ synced: string[]; failed: string[] }>("/api/google/sync", {
    method: "POST",
    body: JSON.stringify({ access_token: accessToken }),
  });
}
