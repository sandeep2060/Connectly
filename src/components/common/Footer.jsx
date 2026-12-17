import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import { X } from 'lucide-react';
import { Logo } from './Logo';

const INFO_TOPICS = {
  about: {
    title: 'About Connectly',
    body: [
      'Connectly is a modern 18+ social discovery, friendship, and dating platform designed around intentional introductions and natural conversations.',
      'This milestone showcases the public landing experience and frontend authentication flows ahead of backend API and Neon PostgreSQL integration.',
    ],
  },
  faq: {
    title: 'Frequently Asked Questions',
    items: [
      {
        q: 'Who can join Connectly?',
        a: 'Connectly is strictly for adults aged 18 and above. Age eligibility is validated during registration.',
      },
      {
        q: 'Is Connectly only for dating?',
        a: 'No. Connectly is built for finding friends, discovering potential dating connections, and meeting interesting people nearby.',
      },
      {
        q: 'Are accounts saved right now?',
        a: 'In this frontend milestone, registration and sign-in run as client-side interactive demonstrations with no database persistence yet.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service (Preview)',
    body: [
      'Members must be at least 18 years old to register or use Connectly. Respectful conduct, authentic representation, and consent-first communication are core expectations.',
      'Full legal terms will be finalized alongside production account onboarding.',
    ],
  },
  privacy: {
    title: 'Privacy Policy (Preview)',
    body: [
      'Connectly is designed with privacy controls in mind, including configurable visibility and location granularity.',
      'In this frontend-only preview, no passwords, personal details, or tokens are persisted to localStorage or transmitted to any server. Only your light/dark theme preference is stored locally.',
    ],
  },
  contact: {
    title: 'Contact Connectly',
    body: [
      'Questions, partnership inquiries, or safety feedback? Reach our product team at hello@connectly.social.',
      'Safety and moderation tools shown on the landing page are product previews for upcoming milestones.',
    ],
  },
};

export function Footer() {
  const [activeTopic, setActiveTopic] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!activeTopic) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setActiveTopic(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTopic]);

  const handleAnchor = (event, hash) => {
    event.preventDefault();
    if (location.pathname !== '/') {
      navigate(`/#${hash}`);
      return;
    }
    const target = document.getElementById(hash);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const topicContent = activeTopic ? INFO_TOPICS[activeTopic] : null;

  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5 lg:col-span-5">
            <Logo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--color-text-secondary)]">
              Meet someone new and build something real. Connectly helps adults (18+) discover nearby people, form genuine friendships, and start thoughtful conversations.
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1 text-xs font-medium text-[var(--color-text-secondary)]">
              <span className="h-2 w-2 rounded-full bg-[#8B5CF6]" aria-hidden="true" />
              18+ Adults-Only Social Discovery
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-primary)]">
                Product
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <a
                    href="/#how-it-works"
                    onClick={(e) => handleAnchor(e, 'how-it-works')}
                    className="text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                  >
                    How it works
                  </a>
                </li>
                <li>
                  <a
                    href="/#features"
                    onClick={(e) => handleAnchor(e, 'features')}
                    className="text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                  >
                    Features
                  </a>
                </li>
                <li>
                  <a
                    href="/#showcase"
                    onClick={(e) => handleAnchor(e, 'showcase')}
                    className="text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                  >
                    Connection modes
                  </a>
                </li>
                <li>
                  <Link
                    to="/register"
                    className="text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                  >
                    Create account
                  </Link>
                </li>
                <li>
                  <Link
                    to="/login"
                    className="text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                  >
                    Sign in
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-primary)]">
                Community
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveTopic('about')}
                    className="text-left text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] cursor-pointer"
                  >
                    About
                  </button>
                </li>
                <li>
                  <a
                    href="/#safety"
                    onClick={(e) => handleAnchor(e, 'safety')}
                    className="text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                  >
                    Safety
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveTopic('faq')}
                    className="text-left text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] cursor-pointer"
                  >
                    FAQ
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-primary)]">
                Legal &amp; Help
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveTopic('terms')}
                    className="text-left text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] cursor-pointer"
                  >
                    Terms
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveTopic('privacy')}
                    className="text-left text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] cursor-pointer"
                  >
                    Privacy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveTopic('contact')}
                    className="text-left text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] cursor-pointer"
                  >
                    Contact
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--color-border)] pt-6 text-xs text-[var(--color-text-secondary)] sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} Connectly. All rights reserved.</p>
          <p>Built for adults 18+ · Frontend milestone preview</p>
        </div>
      </div>

      <AnimatePresence>
        {topicContent && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="footer-topic-title"
          >
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setActiveTopic(null)}
              className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            />
            <m.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4">
                <h3
                  id="footer-topic-title"
                  className="text-lg font-bold tracking-tight text-[var(--color-text-primary)]"
                >
                  {topicContent.title}
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTopic(null)}
                  aria-label="Close dialog"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {topicContent.body && (
                <div className="mt-4 space-y-3 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                  {topicContent.body.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              )}

              {topicContent.items && (
                <dl className="mt-4 space-y-4">
                  {topicContent.items.map((item) => (
                    <div key={item.q}>
                      <dt className="text-sm font-semibold text-[var(--color-text-primary)]">
                        {item.q}
                      </dt>
                      <dd className="mt-1 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                        {item.a}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveTopic(null)}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-2 text-sm font-semibold text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-border-strong)] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </m.div>
          </div>
        )}
      </AnimatePresence>
    </footer>
  );
}
