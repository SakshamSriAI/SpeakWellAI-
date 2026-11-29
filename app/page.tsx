import { FinalCtaSection } from "@/components/landing/FinalCtaSection";
import { Footer } from "@/components/landing/Footer";
import { HeroSection } from "@/components/landing/HeroSection";
import { HowItWorksSection } from "@/components/landing/HowItWorksSection";
import { Navbar } from "@/components/landing/Navbar";
import { PhilosophySection } from "@/components/landing/PhilosophySection";
import { ProblemSection } from "@/components/landing/ProblemSection";
import { SeeTheDifferenceSection } from "@/components/landing/SeeTheDifferenceSection";
import { SpeakingTicker } from "@/components/landing/SpeakingTicker";
import { WhatYouImproveSection } from "@/components/landing/WhatYouImproveSection";

export default function Home() {
  return (
    <div className="paper-grain min-h-screen flex flex-col bg-bg text-ink">
      <Navbar />

      <main className="flex-1">
        <HeroSection />
        <SpeakingTicker />
        <ProblemSection />
        <HowItWorksSection />
        <WhatYouImproveSection />
        <SeeTheDifferenceSection />
        <PhilosophySection />
        <FinalCtaSection />
      </main>

      <Footer />
    </div>
  );
}
