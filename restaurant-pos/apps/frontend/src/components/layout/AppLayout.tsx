import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { io } from 'socket.io-client';
import { useAuthStore } from '../../store/authStore';

const NAV = [
  { to: '/dashboard', icon: '▦',  label: 'Dashboard' },
  { to: '/pos',       icon: '⊞',  label: 'POS' },
  { to: '/orders',    icon: '≡',   label: 'Orders' },
  { to: '/kitchen',   icon: '◈',   label: 'Kitchen' },
  { to: '/menu',      icon: '⊡',   label: 'Menu' },
  { to: '/tables',    icon: '⊟',   label: 'Tables' },
  { to: '/customers', icon: '⊕',   label: 'Customers' },
  { to: '/inventory', icon: '⊞',   label: 'Inventory' },
  { to: '/purchase-register', icon: '🛒',   label: 'Purchase Register' },
  { to: '/quick-grocery-purchase', icon: '🥬', label: 'Quick Purchase' },
  { to: '/employees', icon: '⊙',   label: 'Employees' },
  { to: '/reports',   icon: '◉',   label: 'Reports' },
  { to: '/settings',  icon: '⊛',   label: 'Settings' },
];

const PAGE_TITLES: Record<string, { title: string; sub: string }> = {
  '/dashboard': { title: 'Dashboard',   sub: 'Overview & analytics' },
  '/pos':       { title: 'Point of Sale', sub: 'Create new orders' },
  '/orders':    { title: 'Orders',       sub: 'Manage all orders' },
  '/kitchen':   { title: 'Kitchen Display', sub: 'Live KOT board' },
  '/menu':      { title: 'Menu',         sub: 'Items & categories' },
  '/tables':    { title: 'Tables',       sub: 'Floor management' },
  '/customers': { title: 'Customers',    sub: 'CRM & loyalty' },
  '/inventory': { title: 'Inventory',    sub: 'Stock & suppliers' },
  '/purchase-register': { title: 'Purchase Register', sub: 'Grocery & kitchen purchases' },
  '/quick-grocery-purchase': { title: 'Quick Grocery Purchase', sub: 'Record inventory purchases' },
  '/employees': { title: 'Employees',    sub: 'Staff management' },
  '/reports':   { title: 'Reports',      sub: 'Sales & analytics' },
  '/settings':  { title: 'Settings',     sub: 'Configure restaurant' },
};

export default function AppLayout() {
  const { user, logout } = useAuthStore();
  const [newOrderCount, setNewOrderCount] = useState(0);
  const location = useLocation();
  const page = PAGE_TITLES[location.pathname] ?? { title: 'Restaurant POS', sub: '' };

  useEffect(() => {
    if (!user?.branchId) return;
    const socket = io();
    socket.on('connect', () => socket.emit('join-branch', user.branchId));
    socket.on('new-order', () => setNewOrderCount((count) => count + 1));
    return () => { socket.disconnect(); };
  }, [user?.branchId]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-icon">🍽</div>
          <div className="sidebar-brand-text">
            <div className="sidebar-brand-name">Restaurant POS</div>
            <div className="sidebar-brand-sub">Enterprise Edition</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => { if (item.to === '/orders') setNewOrderCount(0); }}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            >
              <span className="nav-item-icon">{item.icon}</span>
              <span className="nav-item-label">{item.label}</span>
              {item.to === '/orders' && newOrderCount > 0 && (
                <span className="nav-item-badge" aria-label={`${newOrderCount} new orders`}>
                  {newOrderCount > 99 ? '99+' : newOrderCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar">
              {user?.name?.[0]?.toUpperCase() ?? 'U'}
            </div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{user?.name}</div>
              <div className="sidebar-user-role">{user?.role}</div>
            </div>
            <button className="sidebar-logout" onClick={logout} title="Sign out">⏻</button>
          </div>
        </div>
      </aside>

      <div className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <div>
              <div className="topbar-title">{page.title}</div>
              {page.sub && <div className="topbar-sub">{page.sub}</div>}
            </div>
          </div>
          <div className="topbar-right">
            <span className="live-dot" />
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Live</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={logout} aria-label="Log out">
              Log out
            </button>
          </div>
        </header>

        <main className="page-content page-enter">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
