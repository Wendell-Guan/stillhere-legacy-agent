import { redirect } from "next/navigation";

export default function OnboardingLegacyPage() {
  redirect("/onboarding/live?step=legacy");
}
