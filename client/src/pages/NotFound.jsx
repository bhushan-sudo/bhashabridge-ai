import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

/** 404 page. */
export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-navy-950 px-4 text-center text-white">
      <div>
        <Compass className="mx-auto h-10 w-10 text-brand-300" aria-hidden="true" />
        <p className="mt-4 text-sm font-medium uppercase tracking-widest text-brand-300">404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">This page does not exist</h1>
        <p className="mt-3 text-navy-200">The link may be old, or the address may have a typo.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/" className="inline-flex items-center rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-400">
            Back to home
          </Link>
          <Link to="/app" className="inline-flex items-center rounded-lg border border-white/20 px-4 py-2.5 text-sm font-medium text-navy-100 hover:bg-white/5">
            Open dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
