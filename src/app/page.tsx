import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { LandingStory } from "@/app/LandingStory";
import { getGlobalDirectoryPreviews } from "@/lib/public-contact-preview";

export default function Home() {
  return (
    <div className="landing-page min-h-screen">
      <AppHeader />
      <Suspense fallback={<main className="min-h-[80vh]" aria-busy="true" />}>
        <LandingPreview />
      </Suspense>
    </div>
  );
}

async function LandingPreview() {
  const contacts = await getGlobalDirectoryPreviews();

  return <LandingStory contacts={contacts} />;
}
