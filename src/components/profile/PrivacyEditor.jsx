const VISIBILITY_CHOICES = [
  {
    value: 'members',
    title: 'Connectly members',
    desc: 'Only signed-in adult members can view your profile.',
  },
  {
    value: 'public',
    title: 'Public discovery',
    desc: 'Your profile can appear in general Connectly discovery previews.',
  },
  {
    value: 'connections',
    title: 'Connections only',
    desc: 'Only people you have accepted can view your full profile.',
  },
  {
    value: 'hidden',
    title: 'Hidden',
    desc: 'Pause visibility while keeping your account and photos intact.',
  },
];

export function PrivacyEditor({ privacy, onChange }) {
  const toggleField = (field) => {
    onChange({ ...privacy, [field]: !privacy[field] });
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[var(--color-text-primary)]">
          Profile visibility
        </p>
        <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
          Choose who is allowed to view your profile details and photos.
        </p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {VISIBILITY_CHOICES.map((opt) => {
            const active = privacy.profileVisibility === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ ...privacy, profileVisibility: opt.value })}
                className={`rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#8B5CF6] bg-[#8B5CF6]/10'
                    : 'border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--color-border-strong)]'
                }`}
              >
                <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {opt.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
          <div>
            <p className="text-sm font-semibold text-[var(--color-text-primary)]">
              Show online status
            </p>
            <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
              Lets members see when you are actively browsing Connectly.
            </p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(privacy.showOnlineStatus)}
            onChange={() => toggleField('showOnlineStatus')}
            className="mt-1 h-4 w-4 accent-[#8B5CF6] cursor-pointer"
          />
        </label>

        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
          <div>
            <p className="text-sm font-semibold text-[var(--color-text-primary)]">
              Show last active status
            </p>
            <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
              Off by default. When enabled, displays when you were last active.
            </p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(privacy.showLastActive)}
            onChange={() => toggleField('showLastActive')}
            className="mt-1 h-4 w-4 accent-[#8B5CF6] cursor-pointer"
          />
        </label>

        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
          <div>
            <p className="text-sm font-semibold text-[var(--color-text-primary)]">
              Show intentions on profile
            </p>
            <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
              Displays your visible connection intentions to people viewing your profile.
            </p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(privacy.showIntentionsOnProfile)}
            onChange={() => toggleField('showIntentionsOnProfile')}
            className="mt-1 h-4 w-4 accent-[#8B5CF6] cursor-pointer"
          />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="privacy-friend-req"
            className="block text-sm font-medium text-[var(--color-text-primary)]"
          >
            Who can send friend requests
          </label>
          <select
            id="privacy-friend-req"
            value={privacy.friendRequestPermission}
            onChange={(e) =>
              onChange({ ...privacy, friendRequestPermission: e.target.value })
            }
            className="h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text-primary)] focus:border-[#8B5CF6] focus:outline-none"
          >
            <option value="everyone">All Connectly members</option>
            <option value="shared_interests">Members with shared interests</option>
            <option value="nobody">Nobody right now</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="privacy-message-perm"
            className="block text-sm font-medium text-[var(--color-text-primary)]"
          >
            Who can message you
          </label>
          <select
            id="privacy-message-perm"
            value={privacy.messagePermission}
            onChange={(e) =>
              onChange({ ...privacy, messagePermission: e.target.value })
            }
            className="h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text-primary)] focus:border-[#8B5CF6] focus:outline-none"
          >
            <option value="connections">Mutual matches &amp; friends (Recommended)</option>
            <option value="friends_only">Accepted friends only</option>
            <option value="nobody">Nobody right now</option>
          </select>
        </div>
      </div>
    </div>
  );
}
