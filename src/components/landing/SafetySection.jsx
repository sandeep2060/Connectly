import { m } from 'motion/react';
import { Ban, BookOpenCheck, MapPinOff, Shield, SlidersHorizontal } from 'lucide-react';

const SAFETY_PRINCIPLES = [
  {
    icon: Shield,
    title: 'Adults-only community',
    description:
      'Connectly is built strictly for adults aged 18 and older, starting with age eligibility validation at sign-up.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Privacy controls',
    description:
      'Designed with granular visibility preferences so you decide who can view your profile and reach out.',
  },
  {
    icon: Ban,
    title: 'Block and report options',
    description:
      'Planned one-tap block and report workflows to help keep unwanted interactions out of your space.',
  },
  {
    icon: MapPinOff,
    title: 'Location privacy',
    description:
      'Built around approximate distance ranges rather than exact coordinates, protecting your everyday routine.',
  },
  {
    icon: BookOpenCheck,
    title: 'Community guidelines',
    description:
      'Clear expectations around respectful communication, authenticity, and consent across every connection.',
  },
];

export function SafetySection() {
  return (
    <section
      id="safety"
      className="scroll-mt-20 border-t border-[var(--color-border)] bg-[var(--color-surface)]/50 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1 text-xs font-semibold text-[#8B5CF6]">
              Safety by Design
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
              Connections Should Feel Safe.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[var(--color-text-secondary)]">
              Trust begins with thoughtful architecture. We are designing Connectly around clear boundaries, location discretion, and member-controlled privacy from day one.
            </p>
            <p className="mt-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-xs leading-relaxed text-[var(--color-text-secondary)]">
              <strong className="font-semibold text-[var(--color-text-primary)]">
                Milestone note:
              </strong>{' '}
              Safety, moderation, and reporting workflows listed here represent our planned product safeguards and are not yet active backend services in this frontend preview.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {SAFETY_PRINCIPLES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <m.article
                  key={item.title}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.2, delay: idx * 0.04 }}
                  className={`rounded-2xl connectly-card p-5 ${
                    idx === SAFETY_PRINCIPLES.length - 1 ? 'sm:col-span-2' : ''
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B5CF6]/10 text-[#8B5CF6]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-[var(--color-text-primary)]">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                        {item.description}
                      </p>
                    </div>
                  </div>
                </m.article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
