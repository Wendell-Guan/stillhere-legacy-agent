import { redirect } from "next/navigation";

export default function OnboardingReviewPage() {
  redirect("/onboarding/live?sheet=people");
}
