// Landing page at /. Force-dark background regardless of system theme,
// since the hero animation and copy are designed against a dark canvas.

import { Hero } from '@/components/landing/Hero';
import { ProblemSection } from '@/components/landing/ProblemSection';
import { HowItWorks } from '@/components/landing/HowItWorks';
import { TippingSection } from '@/components/landing/TippingSection';
import { TechStack } from '@/components/landing/TechStack';
import { Footer } from '@/components/landing/Footer';

export default function Home() {
  return (
    <div className="min-h-screen bg-black text-white selection:bg-purple-500/40 selection:text-white">
      <Hero />
      <ProblemSection />
      <HowItWorks />
      <TippingSection />
      <TechStack />
      <Footer />
    </div>
  );
}
