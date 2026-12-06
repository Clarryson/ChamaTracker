import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  CalendarDays,
  CreditCard,
  FileBarChart2,
  HandCoins,
  LayoutDashboard,
  Leaf,
  LogOut,
  Megaphone,
  Menu,
  PiggyBank,
  Settings,
  ShieldCheck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type { GroupRole } from '@/types/api.types';
import {
  canViewGroupReports,
  isOfficial,
  ROLE_LABELS,
} from '@/utils/permissions';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  visible: boolean;
}

export function AppLayout({ children }: { children: ReactNode }) {
  const {
    user,
    group,
    isDemoMode,
    unreadNotifications,
    logout,
    switchDemoRole,
    exitDemoMode,
  } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const role = user?.role ?? null;
  const hasGroup = Boolean(user?.groupId || group);

  const navItems: NavItem[] = [
    {
      to: '/dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="h-4 w-4" />,
      visible: true,
    },
    {
      to: '/group',
      label: 'My Chama',
      icon: <Building2 className="h-4 w-4" />,
      visible: true,
    },
    {
      to: '/members',
      label: 'Members',
      icon: <Users className="h-4 w-4" />,
      visible: hasGroup && isOfficial(role),
    },
    {
      to: '/contributions',
      label: 'Contributions',
      icon: <PiggyBank className="h-4 w-4" />,
      visible: hasGroup,
    },
    {
      to: '/loans',
      label: 'Loans',
      icon: <HandCoins className="h-4 w-4" />,
      visible: hasGroup,
    },
    {
      to: '/repayments',
      label: 'Repayments',
      icon: <CreditCard className="h-4 w-4" />,
      visible: hasGroup,
    },
    {
      to: '/meetings',
      label: 'Meetings',
      icon: <CalendarDays className="h-4 w-4" />,
      visible: hasGroup,
    },
    {
      to: '/announcements',
      label: 'Announcements',
      icon: <Megaphone className="h-4 w-4" />,
      visible: hasGroup,
    },
    {
      to: '/reports',
      label: 'Financial Reports',
      icon: <FileBarChart2 className="h-4 w-4" />,
      visible: hasGroup && canViewGroupReports(role),
    },
    {
      to: '/notifications',
      label: 'Notifications',
      icon: <Bell className="h-4 w-4" />,
      visible: true,
    },
    {
      to: '/profile',
      label: 'My Profile',
      icon: <UserCircle2 className="h-4 w-4" />,
      visible: true,
    },
    {
      to: '/settings',
      label: 'Account Settings',
      icon: <Settings className="h-4 w-4" />,
      visible: true,
    },
  ];

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-emerald-950 text-emerald-50">
      <div className="flex items-center justify-between border-b border-emerald-900/80 px-5 py-4">
        <Link to="/dashboard" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-emerald-950 shadow-sm">
            <Leaf className="h-5 w-5 stroke-[2.4]" />
          </div>
          <div>
            <span className="block font-bold tracking-tight text-white">
              Chama Tracker
            </span>
            <span className="block text-[11px] font-medium text-emerald-300">
              {group?.name ?? 'Kenyan Savings Portal'}
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-emerald-200 hover:bg-emerald-900 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
          Navigation
        </p>
        <nav className="space-y-1">
          {navItems
            .filter((item) => item.visible)
            .map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-emerald-100/85 hover:bg-emerald-900/70 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.to === '/notifications' && unreadNotifications > 0 ? (
                  <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-[11px] font-bold text-emerald-950">
                    {unreadNotifications}
                  </span>
                ) : null}
              </NavLink>
            ))}
        </nav>
      </div>

      <div className="border-t border-emerald-900/80 p-4">
        <div className="mb-3 rounded-xl bg-emerald-900/60 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-sm font-bold text-emerald-300 ring-1 ring-emerald-500/40">
              {user?.fullName?.slice(0, 2).toUpperCase() ?? 'CT'}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {user?.fullName}
              </p>
              <p className="flex items-center gap-1 text-xs text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                {role ? ROLE_LABELS[role] : 'No Chama Role Yet'}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-800 bg-emerald-900/40 px-3 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-800 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f5faf6]">
      {/* Desktop sidebar */}
      <aside className="hidden w-68 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-emerald-950/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 w-72 max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        {isDemoMode ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-950 sm:px-6">
            <div className="flex items-center gap-2 font-medium">
              <span className="inline-block h-2 w-2 rounded-full bg-amber-500" />
              <span>
                <strong>Demo Preview Mode</strong> — Offline sample data for{' '}
                <em>Unity Savings Group</em>. Switch roles to inspect each view:
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(
                ['CHAIRPERSON', 'TREASURER', 'SECRETARY', 'MEMBER'] as GroupRole[]
              ).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => switchDemoRole(r)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    role === r
                      ? 'bg-emerald-700 text-white'
                      : 'border border-amber-300 bg-white text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  {ROLE_LABELS[r]}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  exitDemoMode();
                  navigate('/login');
                }}
                className="ml-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100"
              >
                Exit Demo
              </button>
            </div>
          </div>
        ) : null}

        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-emerald-100 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-emerald-200 p-2 text-emerald-900 hover:bg-emerald-50 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-xs font-medium text-slate-500">
                {group ? `${group.name} • ${group.currency}` : 'Chama Tracker Workspace'}
              </p>
              <p className="text-sm font-semibold text-emerald-950">
                Welcome back, {user?.fullName?.split(' ')[0]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/notifications"
              className="relative rounded-xl border border-emerald-100 bg-emerald-50/70 p-2 text-emerald-800 transition hover:bg-emerald-100"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadNotifications > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white">
                  {unreadNotifications}
                </span>
              ) : null}
            </Link>
            <Link
              to="/profile"
              className="hidden items-center gap-2 rounded-xl border border-emerald-100 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 sm:flex"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>{role ? ROLE_LABELS[role] : 'Account'}</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
