import { m } from 'motion/react';
import {
  EyeOff,
  HeartHandshake,
  MapPin,
  MessageCircle,
  Radio,
  Sparkles,
  Tag,
  UserPlus,
} from 'lucide-react';

const FEATURE_ITEMS = [
  {
    id: 'smart-discovery',
    icon: Sparkles,
    title: 'Smart discovery',
    description:
      'Browse thoughtful profile highlights tailored around your hobbies, conversation prompts, and availability.',
    accent: 'text-[#8B5CF6] bg-[#8B5CF6]/10',
  },
  {
    id: 'nearby-people',
    icon: MapPin,
    title: 'Nearby people',
    description:
      'Explore adults in your neighborhood or city without exposing your exact street address.',
    accent: 'text-[#EC4899] bg-[#EC4899]/10',
  },
  {
    id: 'shared-interests',
    icon: Tag,
    title: 'Shared interests',
    description:
      'Spot common ground quickly—from weekend trail runs and indie cinema to specialty coffee and book clubs.',
    accent: 'text-[#8B5CF6] bg-[#8B5CF6]/10',
  },
  {
    id: 'mutual-matching',
    icon: HeartHandshake,
    title: 'Mutual matching',
    description:
      'Connect when interest goes both ways so conversations start with clear mutual curiosity.',
    accent: 'text-[#EC4899] bg-[#EC4899]/10',
  },
  {
    id: 'friend-requests',
    icon: UserPlus,
    title: 'Friend requests',
    description:
      'Send low-pressure friend requests with a short note when you want to build platonic connections.',
    accent: 'text-[#8B5CF6] bg-[#8B5CF6]/10',
  },
  {
    id: 'realtime-conversations',
    icon: MessageCircle,
    title: 'Real-time conversations',
    description:
      'Clean, distraction-free messaging built for flowing dialogue once both people choose to connect.',
    accent: 'text-[#EC4899] bg-[#EC4899]/10',
  },
  {
    id: 'stranger-connect',
    icon: Radio,
    title: 'Stranger Connect',
    description:
      'Opt into spontaneous topic-based icebreakers to meet someone outside your usual social circle.',
    accent: 'text-[#8B5CF6] bg-[#8B5CF6]/10',
  },
  {
    id: 'privacy-controls',
    icon: EyeOff,
    title: 'Privacy controls',
    description:
      'Choose who can discover your profile, pause visibility anytime, and control what details are shown.',
    accent: 'text-[#EC4899] bg-[#EC4899]/10',
  },
];

export function Features() {
  return (
    <section
      id="features"
      className="scroll-mt-20 border-t border-[var(--color-border)] bg-[var(--color-surface)]/45 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#8B5CF6]">
              Product Preview
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
              Everything Built Around Genuine Introductions.
            </h2>
            <p className="mt-4 text-base text-[var(--color-text-secondary)]">
              Preview the core discovery, friendship, and conversation tools planned for the Connectly social experience.
            </p>
          </div>
          <span className="inline-flex w-fit items-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-text-secondary)]">
            Upcoming product features
          </span>
        </div>

        {/* Highlighted visual preview pair */}
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <m.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.22 }}
            className="rounded-3xl connectly-card p-6 sm:p-8"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#8B5CF6]/12 px-3 py-1 text-xs font-semibold text-[#8B5CF6]">
                Discovery Preview
              </span>
              <span className="text-xs text-[var(--color-text-muted)]">Interest-led cards</span>
            </div>
            <h3 className="mt-4 text-xl font-bold text-[var(--color-text-primary)]">
              Shared Interests &amp; Nearby Discovery
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
              Instead of endless noise, profiles surface shared hobbies, approximate distance, and conversation starters up front.
            </p>

            {/* Clean UI mockup card */}
            <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full connectly-gradient-bg text-sm font-bold text-white">
                    S
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                      Samira, 27
                    </p>
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      Within 5 km · Open to friends &amp; coffee
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-[#22C55E]/12 px-2.5 py-1 text-[11px] font-semibold text-[#22C55E]">
                  4 shared interests
                </span>
              </div>
              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {['Ceramic Arts', 'Morning Runs', 'Live Acoustic', 'Matcha'].map((interest) => (
                  <span
                    key={interest}
                    className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {interest}
                  </span>
                ))}
              </div>
            </div>
          </m.div>

          <m.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.22, delay: 0.05 }}
            className="rounded-3xl connectly-card p-6 sm:p-8"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#EC4899]/12 px-3 py-1 text-xs font-semibold text-[#EC4899]">
                Conversation Preview
              </span>
              <span className="text-xs text-[var(--color-text-muted)]">Consent-first chat</span>
            </div>
            <h3 className="mt-4 text-xl font-bold text-[var(--color-text-primary)]">
              Friend Requests &amp; Real-Time Chat
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
              Break the ice naturally with mutual matching, optional friend requests, and topic-based Stranger Connect prompts.
            </p>

            {/* Clean conversation preview snippet */}
            <div className="mt-6 space-y-2.5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#8B5CF6]/15 text-xs font-bold text-[#8B5CF6]">
                  L
                </span>
                <div className="rounded-2xl rounded-tl-sm border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs leading-relaxed text-[var(--color-text-primary)]">
                  Saw you also shoot 35mm film—have you checked out the weekend photo walk?
                </div>
              </div>
              <div className="flex justify-end">
                <div className="rounded-2xl rounded-tr-sm connectly-gradient-bg px-3.5 py-2 text-xs leading-relaxed text-white">
                  Yes! Planning to go this Saturday morning if you want to join.
                </div>
              </div>
            </div>
          </m.div>
        </div>

        {/* All 8 features grid */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURE_ITEMS.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <m.article
                key={feature.id}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.2, delay: (index % 4) * 0.04 }}
                whileHover={{ y: -2 }}
                className="rounded-2xl connectly-card p-5 transition-shadow duration-150 hover:shadow-md"
              >
                <div
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${feature.accent}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[var(--color-text-primary)]">
                  {feature.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                  {feature.description}
                </p>
              </m.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
