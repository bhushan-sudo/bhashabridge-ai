import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Languages, Mic, Sparkles, History, Bookmark, Settings,
  UserRound, LogOut, Menu, X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';

const NAV = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/translate', label: 'Translate', icon: Languages },
  { to: '/app/voice', label: 'Voice translate', icon: Mic },
  { to: '/app/assistant', label: 'AI assistant', icon: Sparkles },
  { to: '/app/history', label: 'History', icon: History },
  { to: '/app/phrases', label: 'Saved phrases', icon: Bookmark },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

function NavItems({ onNavigate }) {
  return (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) => [
            'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
            isActive ? 'bg-brand-500/20 text-white' : 'text-navy-200 hover:bg-white/5 hover:text-white',
          ].join(' ')}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function SidebarBody({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    // straight to /login: the protected layout would redirect there anyway,
    // and this avoids carrying the current path as a "return to" target.
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <NavLink to="/app" onClick={onNavigate} className="flex items-center gap-2 px-2 pt-2">
        <Languages className="h-6 w-6 text-brand-400" aria-hidden="true" />
        <span className="text-base font-semibold tracking-tight text-white">BhashaBridge AI</span>
      </NavLink>

      <NavItems onNavigate={onNavigate} />

      <div className="border-t border-white/10 pt-3">
        <NavLink
          to="/app/profile"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-navy-200 hover:bg-white/5 hover:text-white"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-500/30 text-brand-100">
            <UserRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium text-white">{user?.fullName || 'Your profile'}</span>
            <span className="block truncate text-xs text-navy-300">{user?.email}</span>
          </span>
        </NavLink>

        <button
          type="button"
          onClick={onLogout}
          className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-navy-200 hover:bg-white/5 hover:text-white"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Log out
        </button>
      </div>
    </div>
  );
}

/** The signed-in application shell: sidebar on desktop, drawer on mobile. */
export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => { setOpen(false); }, [location.pathname]);

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* desktop sidebar */}
      <aside className="hidden w-64 shrink-0 bg-navy-950 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarBody />
        </div>
      </aside>

      {/* mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <NavLink to="/app" className="flex items-center gap-2">
          <Languages className="h-5 w-5 text-brand-600" aria-hidden="true" />
          <span className="text-sm font-semibold tracking-tight">BhashaBridge AI</span>
        </NavLink>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={open}
          className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button
            type="button"
            aria-label="Close navigation menu"
            className="absolute inset-0 h-full w-full bg-navy-950/60"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-navy-950 shadow-xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-navy-200 hover:bg-white/10"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <SidebarBody onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
