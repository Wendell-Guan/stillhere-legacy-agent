import { redirect } from "next/navigation";

export default function OnboardingPropertyPage() {
  redirect("/onboarding/live?sheet=assets");
}
