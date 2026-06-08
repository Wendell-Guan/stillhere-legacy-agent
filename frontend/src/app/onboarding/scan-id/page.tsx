"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, CheckCircle } from "lucide-react";
import { StillHereLogo } from "@/components/StillHereLogo";
import { apiRequest } from "@/lib/stillhere-data";

interface PersonalIdentity {
  legalFullName: string;
  dateOfBirth: string;
  homeAddress: string;
  idNumber: string;
  idType: string;
  occupation: string;
  bloodType: string;
  allergies: string;
  primaryDoctorName: string;
  primaryDoctorPhone: string;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  willLocation: string;
  lawyerName: string;
  lawyerPhone: string;
  funeralPreferences: string;
}

const EMPTY_IDENTITY: PersonalIdentity = {
  legalFullName: "",
  dateOfBirth: "",
  homeAddress: "",
  idNumber: "",
  idType: "driver_license",
  occupation: "",
  bloodType: "",
  allergies: "",
  primaryDoctorName: "",
  primaryDoctorPhone: "",
  insuranceProvider: "",
  insurancePolicyNumber: "",
  willLocation: "",
  lawyerName: "",
  lawyerPhone: "",
  funeralPreferences: "",
};

type Stage = "pick" | "scanning" | "confirm" | "saving" | "done";

export default function ScanIdPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [stage, setStage] = useState<Stage>("pick");
  const [preview, setPreview] = useState<string | null>(null);
  const [identity, setIdentity] = useState<PersonalIdentity>(EMPTY_IDENTITY);
  const [error, setError] = useState("");

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  }

  async function handleScan() {
    if (!preview) return;
    setError("");
    setStage("scanning");

    try {
      const [header, b64] = preview.split(",");
      const mimeMatch = header.match(/data:([^;]+);/);
      const mimeType = mimeMatch?.[1] ?? "image/jpeg";

      const res = await apiRequest<{ ok: boolean; extracted: PersonalIdentity }>(
        "/api/intake/scan-id",
        {
          method: "POST",
          body: JSON.stringify({ imageBase64: b64, mimeType }),
        }
      );

      setIdentity({ ...EMPTY_IDENTITY, ...res.extracted });
      setStage("confirm");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed, please try again");
      setStage("pick");
    }
  }

  async function handleSave() {
    setError("");
    setStage("saving");

    try {
      await apiRequest("/api/intake/identity", {
        method: "POST",
        body: JSON.stringify(identity),
      });
      setStage("done");
      setTimeout(() => router.push("/onboarding/live"), 800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed, please try again");
      setStage("confirm");
    }
  }

  function updateField(key: keyof PersonalIdentity, value: string) {
    setIdentity((prev) => ({ ...prev, [key]: value }));
  }

  if (stage === "done") {
    return (
      <main className="intake-page">
        <section className="intake-phone">
          <div className="intake-florals" aria-hidden="true" />
          <div className="intake-content" style={{ alignItems: "center", justifyContent: "center" }}>
            <CheckCircle size={56} strokeWidth={1.5} color="var(--accent)" />
            <p style={{ marginTop: 16, fontSize: 18, fontWeight: 600, color: "var(--ink)" }}>
              Saved!
            </p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="intake-page">
      <section className="intake-phone" aria-label="Scan ID document">
        <div className="intake-florals" aria-hidden="true" />

        <div className="intake-content">
          <StillHereLogo className="intake-logo" priority />

          {stage === "pick" && (
            <>
              <div className="intake-heading">
                <h1>Scan your ID</h1>
                <p>Driver's license or passport — I'll read it for you.</p>
              </div>

              {/* image preview / picker area */}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                style={{
                  width: "100%",
                  aspectRatio: "16/9",
                  borderRadius: 16,
                  border: "2px dashed var(--muted)",
                  background: "white",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  cursor: "pointer",
                  overflow: "hidden",
                  padding: 0,
                }}
              >
                {preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={preview}
                    alt="ID preview"
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <>
                    <Camera size={36} strokeWidth={1.5} color="var(--muted)" />
                    <span style={{ fontSize: 13, color: "var(--muted)" }}>
                      Tap to take a photo or choose from library
                    </span>
                  </>
                )}
              </button>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                style={{ display: "none" }}
                onChange={handleFileChange}
              />

              {error && (
                <p style={{ color: "red", fontSize: 13, textAlign: "center" }}>{error}</p>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%" }}>
                <button
                  className="intake-primary-btn"
                  type="button"
                  disabled={!preview}
                  onClick={handleScan}
                  style={{ opacity: preview ? 1 : 0.4 }}
                >
                  Scan document
                </button>

                <button
                  className="intake-skip"
                  type="button"
                  onClick={() => router.push("/onboarding/live")}
                >
                  Skip for now →
                </button>
              </div>
            </>
          )}

          {stage === "scanning" && (
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 16,
              }}
            >
              <Loader2 size={40} strokeWidth={1.5} color="var(--accent)" className="spin" />
              <p style={{ fontSize: 15, color: "var(--muted)" }}>Reading your document…</p>
            </div>
          )}

          {stage === "confirm" && (
            <>
              <div className="intake-heading">
                <h1>Confirm your details</h1>
                <p>Review what I found and fill in anything missing.</p>
              </div>

              <div
                style={{
                  width: "100%",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  overflowY: "auto",
                  flex: 1,
                }}
              >
                {(
                  [
                    ["legalFullName", "Full legal name"],
                    ["dateOfBirth", "Date of birth (YYYY-MM-DD)"],
                    ["homeAddress", "Home address"],
                    ["idNumber", "ID / License number"],
                    ["occupation", "Occupation"],
                    ["bloodType", "Blood type"],
                    ["allergies", "Allergies"],
                    ["primaryDoctorName", "Primary doctor"],
                    ["primaryDoctorPhone", "Doctor's phone"],
                    ["insuranceProvider", "Insurance provider"],
                    ["insurancePolicyNumber", "Policy number"],
                  ] as [keyof PersonalIdentity, string][]
                ).map(([key, label]) => (
                  <div key={key} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    <label
                      htmlFor={key}
                      style={{ fontSize: 11, color: "var(--muted)", fontWeight: 600 }}
                    >
                      {label}
                    </label>
                    <input
                      id={key}
                      type="text"
                      value={identity[key]}
                      onChange={(e) => updateField(key, e.target.value)}
                      style={{
                        width: "100%",
                        padding: "8px 12px",
                        borderRadius: 10,
                        border: "1.5px solid var(--muted)",
                        background: "white",
                        fontSize: 14,
                        color: "var(--ink)",
                        outline: "none",
                      }}
                    />
                  </div>
                ))}
              </div>

              {error && (
                <p style={{ color: "red", fontSize: 13, textAlign: "center" }}>{error}</p>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%", paddingTop: 8 }}>
                <button
                  className="intake-primary-btn"
                  type="button"
                  onClick={handleSave}
                >
                  Confirm & continue →
                </button>
                <button
                  className="intake-skip"
                  type="button"
                  onClick={() => { setStage("pick"); setPreview(null); }}
                >
                  Retake photo
                </button>
              </div>
            </>
          )}

          {stage === "saving" && (
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 16,
              }}
            >
              <Loader2 size={40} strokeWidth={1.5} color="var(--accent)" className="spin" />
              <p style={{ fontSize: 15, color: "var(--muted)" }}>Saving…</p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
