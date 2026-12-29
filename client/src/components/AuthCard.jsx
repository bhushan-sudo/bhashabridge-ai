import { Languages } from 'lucide-react';
import { Link } from 'react-router-dom';

/** Shared frame for the sign-in, register and password pages. */
export default function AuthCard({ title, subtitle, children, footer }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-brand-900 px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2 text-white">
          <Languages className="h-7 w-7 text-brand-300" aria-hidden="true" />
          <span className="text-lg font-semibold tracking-tight">BhashaBridge AI</span>
        </Link>

        <section className="rounded-2xl border border-white/10 bg-white p-6 shadow-xl sm:p-8">
          <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </section>

        {footer && <p className="mt-4 text-center text-sm text-navy-200">{footer}</p>}
      </div>
    </main>
  );
}
