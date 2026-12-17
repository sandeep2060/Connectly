import { useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { ArrowRight, Coffee, Heart, Sparkles, Users } from 'lucide-react';
import { Button } from '../common/Button';
import authShowcaseImg from '../../assets/auth-showcase.jpg';

const CONNECTION_MODES = [
  {
    id: 'friends',
    label: 'Find Friends',
    icon: Users,
    headline: 'Expand your everyday circle.',
    description:
      'New to a city or looking for people who share your favorite weekend routines? Connect with nearby adults for coffee meetups, study sessions, or hobby clubs.',
    highlights: [
      'Send low-pressure friend requests',
      'Discover people by shared interests',
      'Build lasting local friendships',
    ],
  },
  {
    id: 'dating',
    label: 'Potential Dating',
    icon: Heart,
    headline: 'Explore dating with clarity.',
    description:
      'Meet adults who are upfront about what they are looking for. Take time to get to know someone through natural conversation before deciding what comes next.',
    highlights: [
      'Mutual interest before messaging',
      'Clear intent badges on profiles',
      'No pressure, pace set by both people',
    ],
  },
  {
    id: 'someone-new',
    label: 'Meet Someone New',
    icon: Sparkles,
    headline: 'Stay open to unexpected conversations.',
    description:
      'Sometimes the best connections start with a curious hello. Explore profiles or topic-led icebreakers to cross paths with people you would not normally meet.',
    highlights: [
      'Topic-driven conversation starters',
      'Opt-in Stranger Connect preview',
      'Authentic profiles over endless noise',
    ],
  },
];

export function ConnectionShowcase() {
  const [selectedId, setSelectedId] = useState('friends');
  const activeMode =
    CONNECTION_MODES.find((mode) => mode.id === selectedId) || CONNECTION_MODES[0];

  return (
    <section id="showcase" className="scroll-mt-20 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 rounded-3xl connectly-card p-6 sm:p-10 lg:grid-cols-12 lg:gap-12 lg:p-12">
          {/* Left visual column */}
          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-2xl border border-[var(--color-border)]">
              <img
                src={authShowcaseImg}
                alt="Two young adult friends laughing together over iced matcha and notebooks by a sunlit window"
                width={800}
                height={1067}
                loading="lazy"
                className="aspect-[4/5] w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#12111B]/80 to-transparent"
              />
              <div className="absolute inset-x-4 bottom-4 flex items-center gap-2.5 rounded-xl bg-[#12111B]/75 px-3.5 py-2.5 text-white backdrop-blur-sm">
                <Coffee className="h-4 w-4 shrink-0 text-[#EC4899]" aria-hidden="true" />
                <p className="text-xs font-medium leading-snug">
                  Real conversations happen when both people feel comfortable.
                </p>
              </div>
            </div>
          </div>

          {/* Right interactive showcase column */}
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#EC4899]">
              Your Intent, Your Pace
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
              Find Friends, Explore Dating, or Simply Meet Someone New.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[var(--color-text-secondary)]">
              Everyone arrives with different hopes. Connectly gives you space to share your intent clearly—without rigid formulas or exaggerated promises.
            </p>

            {/* Interactive mode tabs */}
            <div
              className="mt-7 flex flex-wrap gap-2"
              role="tablist"
              aria-label="Connection intent modes"
            >
              {CONNECTION_MODES.map((mode) => {
                const Icon = mode.icon;
                const isActive = mode.id === selectedId;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSelectedId(mode.id)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all duration-150 cursor-pointer ${
                      isActive
                        ? 'connectly-gradient-bg border-transparent text-white shadow-sm'
                        : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{mode.label}</span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <m.div
                key={activeMode.id}
                role="tabpanel"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5 sm:p-6"
              >
                <h3 className="text-lg font-bold text-[var(--color-text-primary)]">
                  {activeMode.headline}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                  {activeMode.description}
                </p>
                <ul className="mt-4 space-y-2">
                  {activeMode.highlights.map((point) => (
                    <li
                      key={point}
                      className="flex items-center gap-2.5 text-sm font-medium text-[var(--color-text-primary)]"
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#8B5CF6]"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </m.div>
            </AnimatePresence>

            <div className="mt-7">
              <Button variant="primary" size="md" to="/register">
                <span>Join Connectly</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
