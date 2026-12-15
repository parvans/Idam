'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Mail, Sparkles, CheckCircle2 } from 'lucide-react';
import { useLocalProfileStore } from '@/store/useLocalProfileStore';
import { hearthApi } from '@/adapters/apiClient';

export default function LoginPage() {
  const router = useRouter();
  const { email, setProfile } = useLocalProfileStore();
  const [inputEmail, setInputEmail] = useState(email);
  const [magicLinkSent, setMagicLinkSent] = useState(false);

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputEmail.trim()) return;
    setProfile({ email: inputEmail.trim(), isAuthenticated: true });
    await hearthApi.loginMagicLink(inputEmail.trim());
    setMagicLinkSent(true);
  };

  const handleDemoEnter = async () => {
    setProfile({ isAuthenticated: true });
    await hearthApi.loginDemo();
    router.push('/onboarding');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-hearth-cream px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-hearth-bark/80 transition hover:text-hearth-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Hearth sandbox
        </Link>

        <div className="rounded-3xl border border-hearth-stone bg-white p-8 shadow-dock">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-hearth-ember text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-hearth-ink">Welcome to Hearth</h1>
              <p className="text-xs text-hearth-bark/75">
                Step into your team&apos;s spatial studio
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={handleDemoEnter}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-hearth-stone bg-white px-4 py-2.5 text-sm font-semibold text-hearth-ink transition hover:bg-hearth-cream"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-hearth-sand text-xs font-bold text-hearth-ember">
                G
              </span>
              Continue with Google OAuth
            </button>
          </div>

          <div className="my-5 flex items-center gap-3 text-xs text-hearth-bark/50">
            <div className="h-px flex-1 bg-hearth-stone" />
            <span>or magic link</span>
            <div className="h-px flex-1 bg-hearth-stone" />
          </div>

          {magicLinkSent ? (
            <div className="space-y-4 rounded-2xl border border-hearth-sage/30 bg-hearth-sage/10 p-4 text-sm">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-hearth-sage" />
                <div>
                  <p className="font-semibold text-hearth-ink">Magic link dispatched</p>
                  <p className="mt-0.5 text-xs text-hearth-bark/80">
                    Simulated sign-in link ready for <span className="font-mono">{inputEmail}</span>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => router.push('/onboarding')}
                className="w-full rounded-xl bg-hearth-sage px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
              >
                Verify &amp; Continue to Desk Setup
              </button>
            </div>
          ) : (
            <form onSubmit={handleMagicLink} className="space-y-3">
              <label className="block space-y-1.5 text-xs font-medium text-hearth-bark">
                <span>Work Email</span>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-hearth-bark/45" />
                  <input
                    type="email"
                    required
                    value={inputEmail}
                    onChange={(e) => setInputEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full rounded-xl border border-hearth-stone bg-hearth-cream/40 py-2 pl-9 pr-3 text-sm text-hearth-ink focus:border-hearth-ember focus:outline-none"
                  />
                </div>
              </label>

              <button
                type="submit"
                className="w-full rounded-xl bg-hearth-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Send Magic Link
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-hearth-stone/70 pt-4 text-center">
            <button
              type="button"
              onClick={handleDemoEnter}
              className="text-xs font-semibold text-hearth-ember hover:underline"
            >
              Skip auth in UI preview → Continue as Demo Member
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
