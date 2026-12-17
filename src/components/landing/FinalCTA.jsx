import { m } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { Button } from '../common/Button';

export function FinalCTA() {
  return (
    <section className="py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <m.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-12 text-center shadow-lg sm:px-12 sm:py-16"
        >
          {/* Restrained top accent bar */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1.5 connectly-gradient-bg"
          />

          <p className="text-xs font-semibold uppercase tracking-widest text-[#8B5CF6]">
            18+ Community
          </p>
          <h2 className="mx-auto mt-3 max-w-2xl text-3xl font-extrabold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
            Someone New Is Waiting to Meet You.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-[var(--color-text-secondary)]">
            Create your Connectly profile in minutes and step into a space designed for real conversation and genuine connection.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button variant="primary" size="lg" to="/register" className="w-full sm:w-auto">
              <span>Create Your Free Account</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="lg" to="/login" className="w-full sm:w-auto">
              <span>Already a member? Sign in</span>
            </Button>
          </div>
        </m.div>
      </div>
    </section>
  );
}
