import React, { useState } from 'react';
import {
  BarChart3,
  BellRing,
  Briefcase,
  Building2,
  CalendarClock,
  Cloud,
  CloudOff,
  Database,
  DollarSign,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Settings,
  Share2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NavSection } from '../../types';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

export const SidebarLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    db,
    activeSection,
    setActiveSection,
    globalSearchQuery,
    setGlobalSearchQuery,
    syncStatus,
    config,
    pullFromSheets,
    currentUser,
    logout,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);

  const pendingFollowUpsCount = db.FollowUps.filter((f) => f.status === 'Pending').length;
  const activeReqsCount = db.Requirements.filter((r) =>
    ['Open', 'Active', 'Partially Fulfilled'].includes(r.status)
  ).length;

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'requirements',
      label: 'Requirements / JD Tracker',
      icon: <Briefcase className="w-4 h-4" />,
      badge: activeReqsCount,
    },
    {
      id: 'candidates',
      label: 'Candidate Management',
      icon: <UserCheck className="w-4 h-4" />,
      badge: db.Candidates.length,
    },
    { id: 'bench', label: 'Bench Resources', icon: <Database className="w-4 h-4" /> },
    { id: 'vendors', label: 'Vendors & Freelancers', icon: <Users className="w-4 h-4" /> },
    { id: 'clients', label: 'Client Management', icon: <Building2 className="w-4 h-4" /> },
    { id: 'sharing', label: 'Requirement Sharing', icon: <Share2 className="w-4 h-4" /> },
    { id: 'interviews', label: 'Interview & Pipeline', icon: <CalendarClock className="w-4 h-4" /> },
    { id: 'commercials', label: 'Commercials & Margins', icon: <DollarSign className="w-4 h-4" /> },
    {
      id: 'followups',
      label: 'Follow-ups & Reminders',
      icon: <BellRing className="w-4 h-4" />,
      badge: pendingFollowUpsCount,
    },
    { id: 'search', label: 'Global Search', icon: <Search className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports & Excel', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings & Users', icon: <Settings className="w-4 h-4" /> },
  ];

  const handleNavClick = (id: NavSection) => {
    setActiveSection(id);
    setMobileOpen(false);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSection('search');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100">
      <div className="px-4 py-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-white shadow-sm">
            AB
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white">Avisoft BDA</h1>
            <p className="text-[11px] text-slate-400">ATS · VMS · CRM</p>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {navItems.map((item) => {
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                    active ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800 space-y-2.5">
        <div className="px-2.5 py-2 rounded-lg bg-slate-800/80 text-xs flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-slate-300">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            {config.appsScriptUrl ? 'Google Sheets' : 'Local Demo Mode'}
          </span>
          <span
            className={`w-2 h-2 rounded-full ${
              syncStatus === 'synced'
                ? 'bg-emerald-400'
                : syncStatus === 'syncing'
                ? 'bg-amber-400 animate-pulse'
                : syncStatus === 'error'
                ? 'bg-rose-400'
                : 'bg-sky-400'
            }`}
          />
        </div>

        {currentUser && (
          <div className="flex items-center justify-between gap-2 px-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-white truncate">{currentUser.name}</p>
              <p className="text-[11px] text-slate-400 truncate">{currentUser.role}</p>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearchQuery}
                onChange={(e) => {
                  setGlobalSearchQuery(e.target.value);
                  if (e.target.value.trim().length > 1 && activeSection !== 'search') {
                    // Let user click or press Enter, or keep non-intrusive
                  }
                }}
                placeholder="Global search: candidate, phone, email, REQ-ID, vendor, client, skills..."
                className="w-full pl-9 pr-20 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 text-xs font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
              >
                Search
              </button>
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {config.appsScriptUrl ? (
              <button
                onClick={pullFromSheets}
                disabled={syncStatus === 'syncing'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                title="Pull latest data from Google Sheets"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    syncStatus === 'syncing' ? 'animate-spin text-indigo-600' : 'text-emerald-600'
                  }`}
                />
                <span className="hidden sm:inline">
                  {syncStatus === 'syncing' ? 'Syncing...' : 'Sync Sheet'}
                </span>
              </button>
            ) : (
              <button
                onClick={() => setActiveSection('settings')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
              >
                {syncStatus === 'error' ? (
                  <CloudOff className="w-3.5 h-3.5" />
                ) : (
                  <Cloud className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">Connect Google Sheet</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
