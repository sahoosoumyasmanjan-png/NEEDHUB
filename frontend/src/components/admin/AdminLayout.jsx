import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Bell,
  ChevronRight,
  ExternalLink,
  LogOut,
  Menu,
  MessageSquareWarning,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Mail,
  X,
} from 'lucide-react';
import api from '../../api';
import useAuth from '../../context/useAuth';
import { adminNavGroups, adminNavItems, quickSearchTargets } from './adminNavigation';
import { AdminConfirmDialog } from './AdminUI';
import './admin.css';

const SIDEBAR_KEY = 'needhub.admin.sidebar-collapsed';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(SIDEBAR_KEY) === 'true'; } catch { return false; }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [counts, setCounts] = useState({
    pendingProviders: 0,
    pendingBookings: 0,
    openComplaints: 0,
    pendingFeedback: 0,
    newContactMessages: 0,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const fetchCounts = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/dashboard');
      const d = data.data || {};
      setCounts({
        pendingProviders: d.pendingProviders || 0,
        pendingBookings: d.pendingBookings || 0,
        openComplaints: d.openComplaints || 0,
        pendingFeedback: d.pendingFeedback || 0,
        newContactMessages: d.newContactMessages || 0,
      });
    } catch {
      // Keep sidebar functional even if summary refresh fails
    }
  }, []);

  useEffect(() => {
    fetchCounts();
    const onRefresh = () => fetchCounts();
    window.addEventListener('needhub:admin-counts-refresh', onRefresh);
    return () => window.removeEventListener('needhub:admin-counts-refresh', onRefresh);
  }, [fetchCounts, location.pathname]);

  useEffect(() => {
    try { localStorage.setItem(SIDEBAR_KEY, String(collapsed)); } catch { /* ignore */ }
  }, [collapsed]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(event.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(event.target)) setProfileOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const currentNav = adminNavItems.find((item) => (
    item.end ? location.pathname === item.path : location.pathname.startsWith(item.path)
  ));
  const currentLabel = currentNav?.label || 'Page Not Found';

  const totalAlerts = counts.pendingProviders + counts.openComplaints + counts.pendingFeedback + counts.newContactMessages;

  const alertItems = [
    { label: 'Pending provider verifications', hint: 'Awaiting document review', count: counts.pendingProviders, to: '/admin/providers', icon: ShieldCheck },
    { label: 'Open complaints', hint: 'Require admin attention', count: counts.openComplaints, to: '/admin/complaints', icon: MessageSquareWarning },
    { label: 'Feedback awaiting moderation', hint: 'Pending approval to publish', count: counts.pendingFeedback, to: '/admin/complaints?tab=feedback', icon: Star },
    { label: 'New contact enquiries', hint: 'Unread messages from visitors', count: counts.newContactMessages, to: '/admin/complaints?tab=contact', icon: Mail },
  ];

  const handleQuickNavigate = (target) => {
    const q = searchQuery.trim();
    const url = q ? `${target.path}?${target.param}=${encodeURIComponent(q)}` : target.path;
    setSearchOpen(false);
    setSearchQuery('');
    navigate(url);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    setLogoutConfirmOpen(false);
    navigate('/admin/login', { replace: true });
    try {
      await logout();
      toast.success('Signed out successfully');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Session cleared, but logout could not be confirmed');
    } finally {
      setLoggingOut(false);
    }
  };

  const initials = (user?.name || 'A').trim().slice(0, 1).toUpperCase();

  return (
    <div className={`adm-shell${collapsed ? ' is-collapsed' : ''}${mobileOpen ? ' is-mobile-open' : ''}`}>
      <aside className="adm-sidebar" aria-label="Admin navigation">
        <div className="adm-sidebar-brand">
          <Link to="/admin" className="adm-brand-link" onClick={() => setMobileOpen(false)}>
            <span className="adm-brand-mark" aria-hidden="true">N</span>
            <span className="adm-brand-text">
              <strong>NEED<span>HUB</span></strong>
              <small>Admin Console</small>
            </span>
          </Link>
          <button
            type="button"
            className="adm-collapse-btn"
            onClick={() => setCollapsed((val) => !val)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        <nav className="adm-sidebar-scroll" aria-label="Admin sections">
          {adminNavGroups.map(({ group, items }) => (
            <div className="adm-nav-group" key={group}>
              <span className="adm-nav-group-label">{group}</span>
              {items.map(({ label, path, icon: Icon, end, badgeKey }) => {
                const badgeCount = badgeKey ? counts[badgeKey] : 0;
                return (
                  <NavLink
                    key={path}
                    to={path}
                    end={Boolean(end)}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? label : undefined}
                    className={({ isActive }) => `adm-nav-link${isActive ? ' is-active' : ''}`}
                  >
                    <Icon />
                    <span>{label}</span>
                    {badgeCount > 0 && <em className="adm-nav-badge">{badgeCount > 99 ? '99+' : badgeCount}</em>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="adm-sidebar-footer">
          <Link
            to="/"
            className="adm-nav-link"
            onClick={() => setMobileOpen(false)}
            title={collapsed ? 'View Public Site' : undefined}
          >
            <ExternalLink />
            <span>View Public Site</span>
          </Link>
          <button
            type="button"
            className="adm-nav-link adm-logout-btn"
            onClick={() => { setMobileOpen(false); setLogoutConfirmOpen(true); }}
            title={collapsed ? 'Sign Out' : undefined}
          >
            <LogOut />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <button
          type="button"
          className="adm-sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div className="adm-main-col">
        <header className="adm-topbar">
          <div className="adm-topbar-left">
            <button
              type="button"
              className="adm-mobile-menu-btn"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((open) => !open)}
            >
              {mobileOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
            <nav className="adm-breadcrumb" aria-label="Breadcrumb">
              <Link to="/admin">Admin</Link>
              {location.pathname !== '/admin' && (
                <>
                  <ChevronRight size={14} aria-hidden="true" />
                  <strong>{currentLabel}</strong>
                </>
              )}
              {location.pathname === '/admin' && (
                <>
                  <ChevronRight size={14} aria-hidden="true" />
                  <strong>Dashboard</strong>
                </>
              )}
            </nav>
          </div>

          <div className="adm-topbar-right">
            <div className="adm-header-search" ref={searchRef}>
              <Search size={16} className="adm-header-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="adm-header-search-input"
                placeholder="Jump or search admin…"
                aria-label="Search admin sections"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setSearchOpen(true);
                }}
              />
              {searchOpen && (
                <div className="adm-popover adm-search-popover" role="listbox" aria-label="Quick search destinations">
                  {quickSearchTargets.map((target) => {
                    const Icon = target.icon;
                    return (
                      <button
                        type="button"
                        key={target.path}
                        onClick={() => handleQuickNavigate(target)}
                      >
                        <Icon size={15} />
                        <span>
                          {searchQuery.trim()
                            ? `${target.label}: "${searchQuery.trim()}"`
                            : target.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="adm-notif-wrap" ref={notifRef}>
              <button
                type="button"
                className="adm-icon-btn"
                aria-label={`Notifications${totalAlerts ? `, ${totalAlerts} pending items` : ''}`}
                aria-expanded={notifOpen}
                onClick={() => { setNotifOpen((val) => !val); setProfileOpen(false); }}
              >
                <Bell size={18} />
                {totalAlerts > 0 && <span className="adm-notif-dot">{totalAlerts > 99 ? '99+' : totalAlerts}</span>}
              </button>
              {notifOpen && (
                <div className="adm-popover" role="region" aria-label="Admin action alerts">
                  <div className="adm-notif-header">
                    <strong>Action Center</strong>
                    <span>{totalAlerts} pending</span>
                  </div>
                  <div className="adm-notif-list">
                    {alertItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.label}
                          to={item.to}
                          className="adm-notif-item"
                          onClick={() => setNotifOpen(false)}
                        >
                          <span className="adm-notif-item-icon"><Icon size={16} /></span>
                          <div>
                            <strong>{item.label}</strong>
                            <small>{item.hint}</small>
                          </div>
                          <span className="adm-notif-count">{item.count}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="adm-profile-wrap" ref={profileRef}>
              <button
                type="button"
                className="adm-profile-trigger"
                aria-expanded={profileOpen}
                aria-label="Admin profile menu"
                onClick={() => { setProfileOpen((val) => !val); setNotifOpen(false); }}
              >
                <span className="adm-avatar">
                  {user?.profileImage ? <img src={user.profileImage} alt="" /> : initials}
                </span>
                <span className="adm-profile-meta">
                  <strong>{user?.name || 'Admin'}</strong>
                  <small>Administrator</small>
                </span>
              </button>
              {profileOpen && (
                <div className="adm-popover" role="menu">
                  <div className="adm-menu-user">
                    <strong>{user?.name || 'Administrator'}</strong>
                    <small>{user?.email || ''}</small>
                  </div>
                  <div className="adm-menu-list">
                    <Link to="/admin/settings" className="adm-menu-item" role="menuitem" onClick={() => setProfileOpen(false)}>
                      <Settings size={15} /> Profile &amp; Settings
                    </Link>
                    <Link to="/" className="adm-menu-item" role="menuitem" onClick={() => setProfileOpen(false)}>
                      <ExternalLink size={15} /> Open Marketplace
                    </Link>
                    <button
                      type="button"
                      className="adm-menu-item is-danger"
                      role="menuitem"
                      onClick={() => { setProfileOpen(false); setLogoutConfirmOpen(true); }}
                    >
                      <LogOut size={15} /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="adm-content">
          <Outlet />
        </main>
      </div>

      <AdminConfirmDialog
        open={logoutConfirmOpen}
        title="Sign out of Admin Console?"
        message="You will need to sign in again with your administrator credentials to access this workspace."
        confirmLabel="Sign Out"
        loading={loggingOut}
        onConfirm={handleLogout}
        onCancel={() => setLogoutConfirmOpen(false)}
      />
    </div>
  );
}
