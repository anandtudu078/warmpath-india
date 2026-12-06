import { AppHeader } from "@/components/AppHeader";
import { LandingStory } from "@/app/LandingStory";

export default function Home() {
  return (
    <div className="landing-page min-h-screen">
      <AppHeader />
      <LandingStory />
    </div>
  );
}
