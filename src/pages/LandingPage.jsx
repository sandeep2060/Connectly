import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Navbar } from '../components/common/Navbar';
import { Footer } from '../components/common/Footer';
import { Hero } from '../components/landing/Hero';
import { SocialDiscovery } from '../components/landing/SocialDiscovery';
import { HowItWorks } from '../components/landing/HowItWorks';
import { Features } from '../components/landing/Features';
import { ConnectionShowcase } from '../components/landing/ConnectionShowcase';
import { SafetySection } from '../components/landing/SafetySection';
import { FinalCTA } from '../components/landing/FinalCTA';

export function LandingPage({ theme, onToggleTheme }) {
  const { hash } = useLocation();

  useEffect(() => {
    document.title = 'Connectly — Meet Someone New. Build Something Real.';
  }, []);

  useEffect(() => {
    if (!hash) return;
    const id = hash.replace('#', '');
    const el = document.getElementById(id);
    if (el) {
      window.requestAnimationFrame(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [hash]);

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[#8B5CF6] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <Navbar theme={theme} onToggleTheme={onToggleTheme} />

      <main id="main-content" className="flex-1">
        <Hero />
        <SocialDiscovery />
        <HowItWorks />
        <Features />
        <ConnectionShowcase />
        <SafetySection />
        <FinalCTA />
      </main>

      <Footer />
    </div>
  );
}
