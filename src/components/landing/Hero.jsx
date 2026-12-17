import { useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  ChevronRight,
  Heart,
  MapPin,
  MessageCircle,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { Button } from '../common/Button';
import profileMaya from '../../assets/profile-maya.jpg';
import profileArjun from '../../assets/profile-arjun.jpg';
import profileElena from '../../assets/profile-elena.jpg';

const HERO_PROFILES = [
  {
    id: 'maya',
    name: 'Maya',
    age: 25,
    city: '2 km away',
    intent: 'Open to friends & dating',
    bio: 'Weekend espresso walks, indie cinema, and neighborhood book swaps.',
    interests: ['Coffee', 'Architecture', 'Film'],
    image: profileMaya,
    alt: 'Maya smiling at an outdoor sunlit cafe table with a ceramic coffee cup',
    badge: 'Shared interests: 3',
  },
  {
    id: 'arjun',
    name: 'Arjun',
    age: 28,
    city: '4 km away',
    intent: 'Looking for new friends',
    bio: 'Product designer who runs river trails before work and hosts vinyl nights.',
    interests: ['Trail Running', 'Jazz', 'Design'],
    image: profileArjun,
    alt: 'Arjun smiling warmly near a sunlit brick architectural courtyard',
    badge: 'Nearby today',
  },
  {
    id: 'elena',
    name: 'Elena',
    age: 26,
    city: '3 km away',
    intent: 'Meet someone new',
    bio: 'Rooftop gardening, 35mm street photography, and trying new bakeries.',
    interests: ['Photography', 'Botany', 'Baking'],
    image: profileElena,
    alt: 'Elena laughing with a vintage 35mm camera in a sunlit rooftop garden',
    badge: 'Active now',
  },
];

export function Hero() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = HERO_PROFILES[activeIndex];
  const nextProfile = HERO_PROFILES[(activeIndex + 1) % HERO_PROFILES.length];
  const thirdProfile = HERO_PROFILES[(activeIndex + 2) % HERO_PROFILES.length];

  const handleCycle = () => {
    setActiveIndex((prev) => (prev + 1) % HERO_PROFILES.length);
  };

  return (
    <section
      id="top"
      className="relative overflow-hidden pt-8 pb-16 sm:pt-12 sm:pb-24 lg:pt-16 lg:pb-28"
    >
      {/* Restrained ambient lighting behind hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 h-[420px] w-[420px] rounded-full bg-[#8B5CF6]/10 blur-[110px] dark:bg-[#8B5CF6]/15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-40 right-24 h-[320px] w-[320px] rounded-full bg-[#EC4899]/10 blur-[110px] dark:bg-[#EC4899]/12"
      />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        {/* Left copy column */}
        <m.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] shadow-xs">
            <span className="flex h-2 w-2 rounded-full bg-[#22C55E]" aria-hidden="true" />
            <span>18+ social discovery · Friends, dating &amp; real talk</span>
          </div>

          <h1 className="mt-6 text-[2.25rem] font-extrabold leading-[1.08] tracking-[-0.03em] text-[var(--color-text-primary)] sm:text-5xl lg:text-[3.5rem]">
            Meet Someone New.
            <span className="mt-1 block connectly-gradient-text">Build Something Real.</span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--color-text-secondary)] sm:text-lg">
            Discover interesting people around you, make meaningful friendships and start conversations that matter.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button variant="primary" size="lg" to="/register" className="w-full sm:w-auto">
              <span>Start Connecting</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              size="lg"
              href="#how-it-works"
              className="w-full sm:w-auto"
            >
              <span>Explore How It Works</span>
            </Button>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-[var(--color-border)] pt-6 text-xs sm:text-sm text-[var(--color-text-secondary)]">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
              <span>Interest-led profiles</span>
            </div>
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
              <span>Friendships &amp; dating</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
              <span>Privacy-first discovery</span>
            </div>
          </div>
        </m.div>

        {/* Right layered profile card composition */}
        <m.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="relative mx-auto w-full max-w-[380px] sm:max-w-[420px] lg:col-span-6 lg:max-w-[450px]"
        >
          <div className="relative h-[470px] sm:h-[520px]">
            {/* Back layer card 3 */}
            <div
              aria-hidden="true"
              className="absolute right-0 top-7 bottom-5 left-10 rotate-[5deg] rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] opacity-60 shadow-lg transition-transform duration-300"
            >
              <img
                src={thirdProfile.image}
                alt=""
                width={540}
                height={720}
                className="h-full w-full rounded-3xl object-cover opacity-40"
              />
            </div>

            {/* Middle layer card 2 */}
            <div
              aria-hidden="true"
              className="absolute right-4 top-3.5 bottom-2.5 left-5 -rotate-[3.5deg] rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] opacity-85 shadow-xl transition-transform duration-300"
            >
              <img
                src={nextProfile.image}
                alt=""
                width={540}
                height={720}
                className="h-full w-full rounded-3xl object-cover opacity-75"
              />
            </div>

            {/* Front active profile card */}
            <AnimatePresence mode="wait">
              <m.article
                key={current.id}
                initial={{ opacity: 0, y: 8, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.985 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 h-full w-full overflow-hidden rounded-3xl connectly-floating-card"
                aria-label={`Profile preview: ${current.name}, ${current.age}`}
              >
                <img
                  src={current.image}
                  alt={current.alt}
                  width={540}
                  height={720}
                  fetchPriority="high"
                  className="h-full w-full object-cover object-top"
                />

                {/* Subtle bottom legibility scrim */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-[#12111B]/92 via-[#12111B]/50 to-transparent"
                />

                {/* Top pill inside card */}
                <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#12111B]/72 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" aria-hidden="true" />
                    {current.badge}
                  </span>
                  <button
                    type="button"
                    onClick={handleCycle}
                    aria-label="Preview next profile card"
                    className="inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-[#211B30] shadow-sm transition-colors hover:bg-white cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Card details */}
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 text-white">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-2xl font-bold tracking-tight">
                      {current.name}, <span className="font-semibold text-white/90">{current.age}</span>
                    </h2>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-white/85">
                      <MapPin className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                      {current.city}
                    </span>
                  </div>

                  <p className="mt-1 text-xs font-medium text-[#E9D5FF]">{current.intent}</p>
                  <p className="mt-2 line-clamp-2 text-sm leading-snug text-white/85">
                    {current.bio}
                  </p>

                  <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                    {current.interests.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur-xs"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </m.article>
            </AnimatePresence>

            {/* Floating connection pill (mid-left overlap, clear of card text) */}
            <div className="animate-gentle-float pointer-events-none absolute -left-4 top-[44%] z-20 hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 shadow-lg sm:flex sm:items-center sm:gap-2.5 lg:-left-12">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#8B5CF6]/12 text-[#8B5CF6]">
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                  New conversation
                </p>
                <p className="text-[11px] text-[var(--color-text-secondary)]">
                  “Coffee near the park?”
                </p>
              </div>
            </div>

            {/* Floating interest match pill (top-right) */}
            <div className="pointer-events-none absolute -right-2 top-20 z-20 hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 shadow-lg sm:flex sm:items-center sm:gap-2 lg:-right-6">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EC4899]/12 text-[#EC4899]">
                <Heart className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-[var(--color-text-primary)]">
                Mutual interest
              </span>
            </div>
          </div>

          {/* Interactive indicator dots below card deck */}
          <div className="mt-5 flex items-center justify-center gap-2" aria-label="Profile preview selector">
            {HERO_PROFILES.map((profile, index) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Show ${profile.name}'s preview`}
                aria-current={index === activeIndex ? 'true' : undefined}
                className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                  index === activeIndex
                    ? 'w-6 connectly-gradient-bg'
                    : 'w-2 bg-[var(--color-border-strong)] hover:bg-[var(--color-text-muted)]'
                }`}
              />
            ))}
          </div>
        </m.div>
      </div>
    </section>
  );
}
