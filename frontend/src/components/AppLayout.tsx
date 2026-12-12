import { useEffect, useState, type ReactNode } from 'react';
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

interface NavGroup {
  heading: string;
  items: NavItem[];
}

export function AppLayout({ children }: { children: ReactNode }) {
  const { user, group, unreadNotifications, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const role = user?.role ?? null;
  const hasGroup = Boolean(user?.groupId || group);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  const navGroups: NavGroup[] = [
    {
      heading: 'Overview',
      items: [
        {
          to: '/dashboard',
          label: 'Dashboard',
          icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
          visible: true,
        },
        {
          to: '/group',
          label: 'My Chama',
          icon: <Building2 className="h-4 w-4" aria-hidden="true" />,
          visible: true,
        },
      ],
    },
    {
      heading: 'Chama Operations',
      items: [
        {
          to: '/members',
          label: 'Members',
          icon: <Users className="h-4 w-4" aria-hidden="true" />,
          visible: hasGroup && isOfficial(role),
        },
        {
          to: '/contributions',
          label: 'Contributions',
          icon: <PiggyBank className="h-4 w-4" aria-hidden="true" />,
          visible: hasGroup,
        },
        {
          to: '/loans',
          label: 'Loans',
          icon: <HandCoins className="h-4 w-4" aria-hidden="true" />,
          visible: hasGroup,
        },
        {
          to: '/repayments',
          label: 'Repayments',
          icon: <CreditCard className="h-4 w-4" aria-hidden="true" />,
          visible: hasGroup,
        },
        {
          to: '/meetings',
          label: 'Meetings',
          icon: <CalendarDays className="h-4 w-4" aria-hidden="true" />,
          visible: hasGroup,
        },
        {
          to: '/announcements',
          label: 'Announcements',
          icon: <Megaphone className="h-4 w-4" aria-hidden="true" />,
          visible: hasGroup,
        },
        {
          to: '/reports',
          label: 'Financial Reports',
          icon: <FileBarChart2 className="h-4 w-4" aria-hidden="true" />,
          visible: hasGroup && canViewGroupReports(role),
        },
      ],
    },
    {
      heading: 'Account',
      items: [
        {
          to: '/notifications',
          label: 'Notifications',
          icon: <Bell className="h-4 w-4" aria-hidden="true" />,
          visible: true,
        },
        {
          to: '/profile',
          label: 'My Profile',
          icon: <UserCircle2 className="h-4 w-4" aria-hidden="true" />,
          visible: true,
        },
        {
          to: '/settings',
          label: 'Account Settings',
          icon: <Settings className="h-4 w-4" aria-hidden="true" />,
          visible: true,
        },
      ],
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
            <Leaf className="h-5 w-5 stroke-[2.4]" aria-hidden="true" />
          </div>
          <div>
            <span className="block font-bold tracking-tight text-white">
              Chama Tracker
            </span>
            <span className="block max-w-[140px] truncate text-[11px] font-medium text-emerald-300">
              {group?.name ?? 'Savings Workspace'}
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-emerald-200 hover:bg-emerald-900 lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav
        aria-label="Primary navigation"
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {navGroups.map((section) => {
          const visibleItems = section.items.filter((item) => item.visible);
          if (visibleItems.length === 0) return null;
          return (
            <div key={section.heading}>
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                {section.heading}
              </p>
              <div className="space-y-1">
                {visibleItems.map((item) => (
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
                      <span
                        aria-label={`${unreadNotifications} unread`}
                        className="rounded-full bg-emerald-400 px-2 py-0.5 text-[11px] font-bold text-emerald-950"
                      >
                        {unreadNotifications}
                      </span>
                    ) : null}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-emerald-900/80 p-4">
        <div className="mb-3 rounded-xl bg-emerald-900/60 p-3">
          <div className="flex items-center gap-2.5">
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-sm font-bold text-emerald-300 ring-1 ring-emerald-500/40"
            >
              {user?.fullName?.slice(0, 2).toUpperCase() ?? 'CT'}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {user?.fullName}
              </p>
              <p className="flex items-center gap-1 text-xs text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {role ? ROLE_LABELS[role] : 'No Group Yet'}
                </span>
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-800 bg-emerald-900/40 px-3 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-800 hover:text-white"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f5faf6]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-emerald-800 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Desktop sidebar */}
      <aside className="hidden w-68 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-emerald-950/60 backdrop-blur-xs"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 w-72 max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-emerald-100 bg-white/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-expanded={sidebarOpen}
              className="rounded-xl border border-emerald-200 p-2 text-emerald-900 hover:bg-emerald-50 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-emerald-950">
                {group ? group.name : 'Chama Tracker'}
              </p>
              <p className="truncate text-xs text-slate-500">
                {group ? `Currency: ${group.currency}` : 'Personal Account'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/notifications"
              className="relative rounded-xl border border-emerald-100 bg-emerald-50/70 p-2 text-emerald-800 transition hover:bg-emerald-100"
              aria-label={
                unreadNotifications > 0
                  ? `Notifications (${unreadNotifications} unread)`
                  : 'Notifications'
              }
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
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
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              <span>{user?.fullName?.split(' ')[0] ?? 'Account'}</span>
              {role ? (
                <span className="text-slate-400">• {ROLE_LABELS[role]}</span>
              ) : null}
            </Link>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 p-4 outline-none sm:p-6 lg:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
