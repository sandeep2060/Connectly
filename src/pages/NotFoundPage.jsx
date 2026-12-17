import { useEffect } from 'react';
import { ArrowLeft, Compass } from 'lucide-react';
import { Navbar } from '../components/common/Navbar';
import { Footer } from '../components/common/Footer';
import { Button } from '../components/common/Button';

export default function NotFoundPage({ theme, onToggleTheme }) {
  useEffect(() => {
    document.title = 'Page Not Found — Connectly';
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      <Navbar theme={theme} onToggleTheme={onToggleTheme} />

      <main className="flex flex-1 items-center justify-center px-4 py-20">
        <div className="w-full max-w-md rounded-3xl connectly-card p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#8B5CF6]/12 text-[#8B5CF6]">
            <Compass className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-[#EC4899]">
            404 · Route Not Found
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
            This page doesn&apos;t exist yet
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            In this milestone, Connectly includes the landing page, sign-up page, and sign-in page. Let&apos;s take you back to familiar ground.
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Button variant="primary" size="md" to="/">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Home</span>
            </Button>
            <Button variant="secondary" size="md" to="/register">
              <span>Create Account</span>
            </Button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
