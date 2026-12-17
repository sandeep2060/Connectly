import { Link } from 'react-router-dom';
import { m } from 'motion/react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Logo } from '../common/Logo';
import { ThemeToggle } from '../common/ThemeToggle';
import authShowcaseImg from '../../assets/auth-showcase.jpg';
import profileMaya from '../../assets/profile-maya.jpg';
import profileArjun from '../../assets/profile-arjun.jpg';

export function AuthLayout({
  children,
  theme,
  onToggleTheme,
  panelBadge = '18+ Social Discovery',
  panelHeadline = 'Meet Someone New. Build Something Real.',
  panelCopy = 'Discover people nearby who share your interests, form genuine friendships, and start conversations that matter.',
}) {
  return (
    <div className="min-h-dvh bg-[var(--color-bg)] lg:grid lg:grid-cols-12">
      {/* Desktop branded visual panel (hidden on mobile per requirements) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-[var(--color-border)] bg-[#12111B] p-10 text-white lg:col-span-5 lg:flex xl:col-span-5 xl:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#8B5CF6]/25 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-[#EC4899]/20 blur-[110px]"
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
            aria-label="Connectly home"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl connectly-gradient-bg shadow-sm">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="9.25" cy="12" r="5" stroke="#FFFFFF" strokeWidth="2.2" />
                <circle
                  cx="14.75"
                  cy="12"
                  r="5"
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                  strokeOpacity="0.9"
                />
              </svg>
            </span>
            <span className="text-lg font-bold tracking-tight text-white">Connectly</span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-medium text-white/90 transition-colors hover:bg-white/15"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to home</span>
          </Link>
        </div>

        <m.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 my-8"
        >
          <div className="relative overflow-hidden rounded-3xl border border-white/12 bg-[#1D1A29] shadow-2xl">
            <img
              src={authShowcaseImg}
              alt="Friends laughing together over coffee at a bright window"
              width={800}
              height={1067}
              className="aspect-[4/4.3] w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#12111B] via-[#12111B]/55 to-transparent"
            />
            <div className="absolute inset-x-0 bottom-0 p-6">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/12 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" aria-hidden="true" />
                {panelBadge}
              </span>
              <h2 className="mt-3 text-2xl font-bold leading-tight tracking-tight text-white">
                {panelHeadline}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/80">{panelCopy}</p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-2xl border border-white/10 bg-[#1D1A29]/90 px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2">
                <img
                  src={profileMaya}
                  alt=""
                  width={32}
                  height={32}
                  className="h-8 w-8 rounded-full border-2 border-[#1D1A29] object-cover"
                />
                <img
                  src={profileArjun}
                  alt=""
                  width={32}
                  height={32}
                  className="h-8 w-8 rounded-full border-2 border-[#1D1A29] object-cover"
                />
              </div>
              <p className="text-xs text-white/85">
                Friendships, potential dating, and thoughtful dialogue.
              </p>
            </div>
          </div>
        </m.div>

        <p className="relative z-10 text-xs text-white/55">
          &copy; {new Date().getFullYear()} Connectly · Adults-only community (18+)
        </p>
      </aside>

      {/* Form column */}
      <div className="flex min-h-dvh flex-col lg:col-span-7">
        <header className="flex items-center justify-between px-4 py-4 sm:px-8 lg:justify-end">
          <div className="flex items-center gap-3 lg:hidden">
            <Logo compact />
            <span className="text-base font-bold tracking-tight text-[var(--color-text-primary)]">
              Connectly
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] lg:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Home</span>
            </Link>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-4 pt-2 pb-12 sm:px-8">
          <m.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-[440px]"
          >
            {children}
          </m.div>
        </main>
      </div>
    </div>
  );
}
