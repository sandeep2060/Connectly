import { m } from 'motion/react';
import { Compass, MessageCircleHeart, UserPlus } from 'lucide-react';

const DISCOVERY_PILLARS = [
  {
    icon: Compass,
    title: 'Discover People',
    description: 'Find interesting people who share your interests.',
    accent: 'text-[#8B5CF6] bg-[#8B5CF6]/10',
  },
  {
    icon: UserPlus,
    title: 'Build Friendships',
    description: 'Send friend requests and develop meaningful connections.',
    accent: 'text-[#EC4899] bg-[#EC4899]/10',
  },
  {
    icon: MessageCircleHeart,
    title: 'Start Conversations',
    description: 'Chat with people and get to know them.',
    accent: 'text-[#8B5CF6] bg-[#8B5CF6]/10',
  },
];

export function SocialDiscovery() {
  return (
    <section
      id="discovery"
      className="border-t border-[var(--color-border)] bg-[var(--color-surface)]/50 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#8B5CF6]">
            Social Discovery
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
            Your Next Connection Starts Here.
          </h2>
          <p className="mt-4 text-base text-[var(--color-text-secondary)]">
            Designed to make meeting someone new feel natural, welcoming, and free of pressure.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {DISCOVERY_PILLARS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <m.article
                key={item.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.22, delay: idx * 0.05, ease: 'easeOut' }}
                whileHover={{ y: -3 }}
                className="rounded-2xl connectly-card p-6 sm:p-8 transition-shadow duration-200 hover:shadow-lg"
              >
                <div
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${item.accent}`}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mt-5 text-xl font-bold tracking-tight text-[var(--color-text-primary)]">
                  {item.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-text-secondary)] sm:text-[0.9375rem]">
                  {item.description}
                </p>
              </m.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
