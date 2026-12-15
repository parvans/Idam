import Link from 'next/link';
import {
  ArrowRight,
  Headphones,
  MessageSquareHeart,
  Radio,
  Sparkles,
  Users,
} from 'lucide-react';
import { HeroSandbox } from '@/components/sandbox/HeroSandbox';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-hearth-cream text-hearth-ink">
      {/* Top Navbar */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-hearth-ember text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="text-xl font-bold tracking-tight">Hearth</span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-hearth-bark/85 md:flex">
          <a href="#sandbox" className="transition hover:text-hearth-ink">
            Live Sandbox
          </a>
          <Link href="/invite/design-critique-2026" className="transition hover:text-hearth-ink">
            Guest Lobby Preview
          </Link>
          <Link href="/workspace/hearth-hq" className="transition hover:text-hearth-ink">
            Demo Office
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-xl px-4 py-2 text-sm font-semibold text-hearth-bark transition hover:bg-hearth-sand"
          >
            Sign in
          </Link>
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-1.5 rounded-xl bg-hearth-ink px-4 py-2 text-sm font-semibold text-white shadow-card transition hover:opacity-90"
          >
            Set up desk
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <main className="mx-auto max-w-6xl px-6 pb-20 pt-6">
        <section className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-hearth-stone bg-white px-4 py-1.5 text-xs font-semibold text-hearth-bark shadow-sm">
            <span className="h-2 w-2 rounded-full bg-hearth-sage" />
            Audio-First Spatial Office • Zero Calendar Links
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-hearth-ink sm:text-5xl">
            Spontaneous hallway moments,{' '}
            <span className="text-hearth-ember">without webcam fatigue.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-hearth-bark/80 sm:text-lg">
            Hearth replaces rigid meeting links and binary online dots with a 60fps virtual
            studio. Walk over to talk, respect deep-focus boundaries, and keep persistent project
            rooms alive.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/workspace/hearth-hq"
              className="inline-flex items-center gap-2 rounded-2xl bg-hearth-ember px-6 py-3 text-sm font-semibold text-white shadow-dock transition hover:opacity-95"
            >
              Enter Demo Studio
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-2xl border border-hearth-stone bg-white px-6 py-3 text-sm font-semibold text-hearth-ink shadow-card transition hover:bg-hearth-sand/50"
            >
              Sign in / Create Desk
            </Link>
          </div>
        </section>

        {/* Playable Live Mini-Office Sandbox */}
        <section id="sandbox" className="mt-10">
          <HeroSandbox />
        </section>

        {/* Core Pillars */}
        <section className="mt-16 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-hearth-stone bg-white p-6 shadow-card">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-hearth-ember/10 text-hearth-ember">
              <Radio className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-hearth-ink">Walk-Over Spatial Audio</h2>
            <p className="mt-2 text-sm leading-relaxed text-hearth-bark/80">
              Volume attenuates naturally by distance and pans in stereo. Step onto a Huddle Mat
              to spark an ephemeral bubble—no call-accept modals required.
            </p>
          </div>

          <div className="rounded-2xl border border-hearth-stone bg-white p-6 shadow-card">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-hearth-sage/15 text-hearth-sage">
              <Headphones className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-hearth-ink">Deep-Focus Boundaries</h2>
            <p className="mt-2 text-sm leading-relaxed text-hearth-bark/80">
              Switch between <em>Open Door</em>, <em>Headphones On</em>, and <em>Pairing</em>.
              Teammates send a Gentle Knock instead of interrupting your flow.
            </p>
          </div>

          <div className="rounded-2xl border border-hearth-stone bg-white p-6 shadow-card">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-hearth-sky/15 text-hearth-sky">
              <Users className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-hearth-ink">Persistent Project Rooms</h2>
            <p className="mt-2 text-sm leading-relaxed text-hearth-bark/80">
              Walled rooms isolate audio completely and retain multiplayer Tldraw whiteboards,
              markdown scratchpads, pinned links, and AI hallway recaps.
            </p>
          </div>
        </section>

        {/* Bottom quick route bar */}
        <section className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-hearth-stone bg-hearth-sand/55 px-6 py-4 text-sm">
          <div className="flex items-center gap-2 text-hearth-bark">
            <MessageSquareHeart className="h-4 w-4 text-hearth-ember" />
            <span>Testing external collaboration?</span>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/invite/design-critique-2026"
              className="font-semibold text-hearth-ink underline decoration-hearth-ember/50 underline-offset-4 hover:text-hearth-ember"
            >
              Open Guest Invite Lobby (/invite/token)
            </Link>
            <Link
              href="/workspace/hearth-hq/room/room-design-studio"
              className="font-semibold text-hearth-ink underline decoration-hearth-ember/50 underline-offset-4 hover:text-hearth-ember"
            >
              Open Focused Room View
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
