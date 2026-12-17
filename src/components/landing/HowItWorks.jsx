import { m } from 'motion/react';
import { MessageSquare, Sparkles, UserCheck } from 'lucide-react';

const STEPS = [
  {
    step: '01',
    title: 'Create Your Profile',
    description:
      'Share your hobbies, favorite weekend spots, and whether you are open to new friends, dating, or casual chats.',
    icon: UserCheck,
  },
  {
    step: '02',
    title: 'Discover New People',
    description:
      'Browse thoughtful profiles from adults nearby who align with your interests and conversation style.',
    icon: Sparkles,
  },
  {
    step: '03',
    title: 'Connect and Chat',
    description:
      'Send a friend request or respond to a mutual spark, then start a real conversation at your own pace.',
    icon: MessageSquare,
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#EC4899]">
            How It Works
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
            Three Simple Steps to Start Meeting People.
          </h2>
          <p className="mt-4 text-base text-[var(--color-text-secondary)]">
            No complicated onboarding. Set up your presence in minutes and explore at your own rhythm.
          </p>
        </div>

        {/* Desktop horizontal timeline / Mobile vertical timeline */}
        <div className="relative mt-12">
          {/* Desktop horizontal connector */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-12 right-12 top-9 hidden h-px bg-[var(--color-border)] lg:block"
          />

          <ol className="relative space-y-6 lg:grid lg:grid-cols-3 lg:gap-8 lg:space-y-0">
            {STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <m.li
                  key={item.step}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.22, delay: idx * 0.06, ease: 'easeOut' }}
                  className="relative flex gap-4 lg:block"
                >
                  {/* Mobile vertical line */}
                  {idx < STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute left-[22px] top-12 bottom-[-24px] w-px bg-[var(--color-border)] lg:hidden"
                    />
                  )}

                  <div className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm font-bold text-[#8B5CF6] shadow-xs lg:h-[72px] lg:w-[72px] lg:rounded-3xl">
                    <span className="lg:hidden">{item.step}</span>
                    <div className="hidden lg:flex lg:flex-col lg:items-center">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                        Step
                      </span>
                      <span className="text-lg font-extrabold connectly-gradient-text">
                        {item.step}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 rounded-2xl connectly-card p-5 sm:p-6 lg:mt-6">
                    <div className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                        {item.step}
                      </span>
                    </div>
                    <h3 className="mt-2.5 text-lg font-bold tracking-tight text-[var(--color-text-primary)] sm:text-xl">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                      {item.description}
                    </p>
                  </div>
                </m.li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
