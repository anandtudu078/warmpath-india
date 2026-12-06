import { AppHeader } from "@/components/AppHeader";
import { LandingStory } from "@/app/LandingStory";
import { getGlobalDirectoryPreviews } from "@/lib/public-contact-preview";

export default async function Home() {
  const contacts = await getGlobalDirectoryPreviews();

  return (
    <div className="landing-page min-h-screen">
      <AppHeader />
      <LandingStory contacts={contacts} />
    </div>
  );
}
