import { Link } from 'react-router-dom';
import {
  ArrowRight, Languages, Mic, Sparkles, History, Bookmark, ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';

const FEATURES = [
  {
    icon: Languages,
    title: 'Text translation',
    text: '23 languages, four tones — formal, natural, classic and code-mixed — with automatic source detection.',
  },
  {
    icon: Mic,
    title: 'Voice translation',
    text: 'Speak in any Indian language, get the transcript, the translation and the spoken translation.',
  },
  {
    icon: Sparkles,
    title: 'Context & tone',
    text: 'Meaning, idioms, cultural notes and alternative phrasings — so you know what was really said.',
  },
  {
    icon: History,
    title: 'Translation history',
    text: 'Every translation is kept in your personal history, ready to copy or reuse.',
  },
  {
    icon: Bookmark,
    title: 'Saved phrases',
    text: 'Keep the sentences you use often in a phrase book you can open any time.',
  },
  {
    icon: ShieldCheck,
    title: 'Private by design',
    text: 'Your data stays yours: row-level security on every table, audio deleted after each request.',
  },
];

const STEPS = [
  { n: '01', title: 'Choose your languages', text: 'Pick a source language or let BhashaBridge detect it.' },
  { n: '02', title: 'Type or speak', text: 'Type the sentence or record your voice for up to 30 seconds.' },
  { n: '03', title: 'Read, hear, understand', text: 'Get the translation, listen to it, and see what it really means.' },
];

/** Public landing page. */
export default function Home() {
  const { user } = useAuth();
  const start = user ? '/app' : '/register';

  return (
    <div className="min-h-screen bg-navy-950 text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Link to="/" className="flex items-center gap-2">
          <Languages className="h-6 w-6 text-brand-400" aria-hidden="true" />
          <span className="text-base font-semibold tracking-tight">BhashaBridge AI</span>
        </Link>
        <nav className="flex items-center gap-2 text-sm">
          {user ? (
            <Link to="/app" className="btn-primary">Open dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="rounded-lg px-3 py-2 text-navy-200 hover:text-white">Sign in</Link>
              <Link to="/register" className="btn-primary">Get started</Link>
            </>
          )}
        </nav>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute -top-32 right-0 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" aria-hidden="true" />
        <div className="mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-6 sm:pt-20">
          <p className="text-sm font-medium uppercase tracking-widest text-brand-300">AI translation for India</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
            Every Indian Language. <span className="text-brand-300">One Connection.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-navy-200">
            Translate text and voice between Indian languages — and understand the tone, the idioms
            and the culture behind every sentence.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={start} className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-5 py-3 text-sm font-medium text-white hover:bg-brand-400">
              Start translating <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/login" className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-5 py-3 text-sm font-medium text-navy-100 hover:bg-white/5">
              Sign in
            </Link>
          </div>

          <dl className="mt-14 grid grid-cols-2 gap-6 sm:grid-cols-4">
            <div><dt className="text-2xl font-semibold">23</dt><dd className="text-sm text-navy-300">languages</dd></div>
            <div><dt className="text-2xl font-semibold">4</dt><dd className="text-sm text-navy-300">tones per text</dd></div>
            <div><dt className="text-2xl font-semibold">30s</dt><dd className="text-sm text-navy-300">voice clips</dd></div>
            <div><dt className="text-2xl font-semibold">7</dt><dd className="text-sm text-navy-300">perspectives</dd></div>
          </dl>
        </div>
      </section>

      <section className="bg-white text-slate-900">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Everything a conversation needs</h2>
          <p className="mt-2 max-w-2xl text-slate-600">
            Not just word-for-word translation — meaning, tone and alternatives, in one place.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <article key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-navy-900">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">How it works</h2>
          <ol className="mt-10 grid gap-6 sm:grid-cols-3">
            {STEPS.map((step) => (
              <li key={step.n}>
                <span className="text-sm font-semibold text-brand-300">{step.n}</span>
                <h3 className="mt-2 text-lg font-medium">{step.title}</h3>
                <p className="mt-1 text-sm text-navy-200">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-white text-slate-900">
        <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Ready to bridge the gap?</h2>
          <p className="mt-2 text-slate-600">Create a free account and translate your first sentence in a minute.</p>
          <Link to={start} className="btn-primary mt-6">Get started</Link>
        </div>
      </section>

      <footer className="border-t border-white/10 bg-navy-950">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-navy-300 sm:flex-row sm:px-6">
          <span>BhashaBridge AI — Every Indian Language. One Connection.</span>
          <span>Powered by Sarvam AI</span>
        </div>
      </footer>
    </div>
  );
}
