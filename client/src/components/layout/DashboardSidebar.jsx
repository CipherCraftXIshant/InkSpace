import React, { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  PenTool,
  Bookmark,
  Settings,
  ExternalLink,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function DashboardSidebar({ onClose }) {
  const navigate = useNavigate();
  const { currentUser, logout } = useAuth();
  const [logoutError, setLogoutError] = useState('');

  const user = currentUser || {
    name: 'Alex Morgan',
    email: 'alex@inkspace.dev',
    avatar:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80',
  };

  const handleSignOut = async () => {
    try {
      await logout();
      if (onClose) onClose();
      navigate('/');
    } catch (error) {
      setLogoutError(error.message || 'Unable to sign out. Please try again.');
    }
  };

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, end: true },
    { name: 'My Posts', path: '/dashboard/posts', icon: FileText },
    { name: 'New Post', path: '/dashboard/editor', icon: PenTool },
    { name: 'Bookmarks', path: '/dashboard/bookmarks', icon: Bookmark },
    { name: 'Settings', path: '/dashboard/settings', icon: Settings },
  ];

  return (
    <aside className="w-64 h-full bg-[#FFFFFF] dark:bg-[#18181B] border-r border-[#ECECE8] dark:border-[#27272A] flex flex-col justify-between select-none transition-colors">
      <div>
        {logoutError && (
          <p role="alert" className="px-4 pt-3 text-xs text-red-700 dark:text-red-300">
            {logoutError}
          </p>
        )}
        {/* Header */}
        <div className="h-16 px-6 border-b border-[#ECECE8] dark:border-[#27272A] flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <span className="font-serif font-bold text-xl text-[#121212] dark:text-[#F4F4F6]">InkSpace</span>
            <span className="text-[10px] uppercase font-semibold tracking-wider bg-[#F4F4F5] dark:bg-[#27272A] text-[#525252] dark:text-[#D4D4D8] px-2 py-0.5 rounded">
              Author
            </span>
          </Link>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-1 text-[#71717A] hover:text-[#121212] dark:hover:text-white"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#121212] dark:bg-white text-white dark:text-[#121212] shadow-2xs'
                      : 'text-[#4A4A4A] dark:text-[#A1A1AA] hover:text-[#121212] dark:hover:text-white hover:bg-[#F8F8F6] dark:hover:bg-[#27272A]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Footer Area */}
      <div className="p-4 border-t border-[#ECECE8] dark:border-[#27272A] space-y-2">
        <Link
          to="/"
          className="flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs font-medium text-[#737373] dark:text-[#A1A1AA] hover:text-[#121212] dark:hover:text-white hover:bg-[#F8F8F6] dark:hover:bg-[#27272A] transition-colors"
        >
          <ExternalLink className="w-4 h-4" />
          <span>View Public Site</span>
        </Link>

        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer text-left"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>

        {/* User Card */}
        <Link
          to="/dashboard/settings"
          onClick={onClose}
          className="pt-2 flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-[#FAF9F5] dark:hover:bg-[#27272A] transition-colors group"
        >
          {user.avatar ? (
            <img
              src={user.avatar}
              alt={user.name}
              className="w-8 h-8 rounded-full object-cover border border-[#ECECE8] dark:border-[#27272A] group-hover:border-[#121212] dark:group-hover:border-white"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#121212] dark:bg-white text-white dark:text-[#121212] text-xs font-semibold flex items-center justify-center border border-[#ECECE8] dark:border-[#27272A]">
              {(user.name || 'A').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#121212] dark:text-[#F4F4F6] truncate group-hover:underline">
              {user.name}
            </p>
            <p className="text-[11px] text-[#8A8A8A] dark:text-[#71717A] truncate">{user.email}</p>
          </div>
        </Link>
      </div>
    </aside>
  );
}
