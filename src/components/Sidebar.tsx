import React, { useState } from 'react';
import { 
  Building2, 
  DoorOpen, 
  Users, 
  KeyRound, 
  FileText, 
  LogOut, 
  User, 
  Menu, 
  X, 
  ShieldCheck, 
  UserCheck, 
  ChevronRight,
  ArrowLeftRight,
  Plus
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type NavTab = 'properties' | 'rooms' | 'keytags' | 'leases' | 'tenant-portal' | 'profile';

interface SidebarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  onOpenCreateProperty?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  onOpenCreateProperty,
}) => {
  const { 
    currentUser, 
    roles, 
    isAdmin, 
    isTenant, 
    hasBothRoles, 
    activeDashboard, 
    setActiveDashboard, 
    signOut 
  } = useAuth();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const getInitials = (name?: string, email?: string) => {
    if (name) {
      const parts = name.trim().split(' ');
      if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
      return parts[0].slice(0, 2).toUpperCase();
    }
    if (email) return email.slice(0, 2).toUpperCase();
    return 'BP';
  };

  const initials = getInitials(currentUser?.displayName, currentUser?.email);

  const handleNavClick = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileDrawerOpen(false);
  };

  const navContent = (
    <div className="flex flex-col justify-between h-full p-4 sm:p-5">
      <div className="space-y-6">
        
        {/* Logo & Brand Header */}
        <div className="flex items-center gap-3 px-2 pt-1 pb-2 border-b border-neutral-800">
          <div className="w-10 h-10 rounded-xl bg-lime-400 text-neutral-950 flex items-center justify-center font-bold shadow-md shadow-lime-400/20 shrink-0">
            <Building2 className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div className="overflow-hidden">
            <span className="text-base font-black tracking-tight text-white block leading-tight truncate">
              Bilo Properties
            </span>
            <span className="text-[10px] font-bold tracking-wider uppercase text-lime-400 block truncate">
              {activeDashboard === 'admin' ? 'Admin Management' : 'Resident Portal'}
            </span>
          </div>
        </div>

        {/* Dual Role Switcher (Visible if user holds both admin and tenant roles) */}
        {hasBothRoles && (
          <div className="bg-neutral-950 p-1.5 rounded-xl border border-neutral-800">
            <div className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider px-2 py-1 flex items-center justify-between">
              <span>Current View</span>
              <ArrowLeftRight className="w-3 h-3 text-lime-400" />
            </div>
            <div className="grid grid-cols-2 gap-1 mt-1">
              <button
                onClick={() => {
                  setActiveDashboard('admin');
                  if (activeTab === 'tenant-portal') setActiveTab('properties');
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  activeDashboard === 'admin'
                    ? 'bg-lime-400 text-neutral-950 shadow-sm'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>

              <button
                onClick={() => {
                  setActiveDashboard('tenant');
                  setActiveTab('tenant-portal');
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  activeDashboard === 'tenant'
                    ? 'bg-lime-400 text-neutral-950 shadow-sm'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Tenant</span>
              </button>
            </div>
          </div>
        )}

        {/* Navigation Items */}
        <nav className="space-y-1.5">
          {activeDashboard === 'admin' ? (
            <>
              <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Property Management
              </div>

              <button
                id="nav-side-properties"
                onClick={() => handleNavClick('properties')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === 'properties'
                    ? 'bg-lime-400 text-neutral-950 font-bold shadow-md shadow-lime-400/20'
                    : 'text-neutral-300 hover:text-white hover:bg-neutral-800/80'
                }`}
              >
                <Building2 className="w-4 h-4 shrink-0" />
                <span>Properties & Units</span>
              </button>

              <button
                id="nav-side-rooms"
                onClick={() => handleNavClick('rooms')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === 'rooms'
                    ? 'bg-lime-400 text-neutral-950 font-bold shadow-md shadow-lime-400/20'
                    : 'text-neutral-300 hover:text-white hover:bg-neutral-800/80'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                <span>Rooms & Tenants</span>
              </button>

              <button
                id="nav-side-keytags"
                onClick={() => handleNavClick('keytags')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === 'keytags'
                    ? 'bg-lime-400 text-neutral-950 font-bold shadow-md shadow-lime-400/20'
                    : 'text-neutral-300 hover:text-white hover:bg-neutral-800/80'
                }`}
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>Keys Registry &amp; Tags</span>
              </button>

              <button
                id="nav-side-leases"
                onClick={() => handleNavClick('leases')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === 'leases'
                    ? 'bg-lime-400 text-neutral-950 font-bold shadow-md shadow-lime-400/20'
                    : 'text-neutral-300 hover:text-white hover:bg-neutral-800/80'
                }`}
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>Lease Agreements</span>
              </button>

              {onOpenCreateProperty && (
                <div className="pt-2">
                  <button
                    onClick={() => {
                      onOpenCreateProperty();
                      setMobileDrawerOpen(false);
                    }}
                    className="w-full mt-2 py-2.5 px-3 bg-neutral-800 hover:bg-neutral-750 text-lime-400 border border-lime-500/30 hover:border-lime-400 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2"
                  >
                    <Plus className="w-4 h-4 text-lime-400" />
                    <span>Add New Property</span>
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Tenant Portal
              </div>

              <button
                id="nav-side-tenant-dashboard"
                onClick={() => handleNavClick('tenant-portal')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === 'tenant-portal'
                    ? 'bg-lime-400 text-neutral-950 font-bold shadow-md shadow-lime-400/20'
                    : 'text-neutral-300 hover:text-white hover:bg-neutral-800/80'
                }`}
              >
                <DoorOpen className="w-4 h-4 shrink-0" />
                <span>My Room & Tenancy</span>
              </button>

              <button
                id="nav-side-tenant-keys"
                onClick={() => handleNavClick('tenant-portal')}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-neutral-300 hover:text-white hover:bg-neutral-800/80 transition-all"
              >
                <KeyRound className="w-4 h-4 shrink-0 text-lime-400" />
                <span>My Key Tags & Access</span>
              </button>

              <button
                id="nav-side-tenant-lease"
                onClick={() => handleNavClick('tenant-portal')}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-neutral-300 hover:text-white hover:bg-neutral-800/80 transition-all"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>Lease Agreement</span>
              </button>
            </>
          )}

          {/* Profile Navigation Link */}
          <div className="pt-2 border-t border-neutral-800/80">
            <button
              id="nav-side-profile"
              onClick={() => handleNavClick('profile')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'profile'
                  ? 'bg-lime-400 text-neutral-950 font-bold shadow-md shadow-lime-400/20'
                  : 'text-neutral-300 hover:text-white hover:bg-neutral-800/80'
              }`}
            >
              <User className="w-4 h-4 shrink-0" />
              <span>User Profile</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Bottom User Info Row (Clicking name navigates to Profile, right has logout) */}
      <div className="pt-4 border-t border-neutral-800">
        <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
          
          {/* Avatar & Name -> navigates to profile */}
          <div 
            onClick={() => handleNavClick('profile')}
            className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer group"
            title="View Profile Page"
          >
            {currentUser?.photoURL ? (
              <img 
                src={currentUser.photoURL} 
                alt={currentUser.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover border border-neutral-700 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-lime-400/20 border border-lime-400/40 text-lime-400 font-extrabold text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            
            <div className="min-w-0 flex-1">
              <span className="text-xs font-bold text-white group-hover:text-lime-400 transition-colors block truncate">
                {currentUser?.displayName || 'User'}
              </span>
              <span className="text-[10px] text-neutral-400 block truncate">
                {roles.join(' & ')}
              </span>
            </div>
          </div>

          {/* Logout Button */}
          <button
            id="sidebar-logout-btn"
            onClick={() => signOut()}
            className="p-2 text-neutral-400 hover:text-rose-400 hover:bg-neutral-900 rounded-lg transition-colors shrink-0"
            title="Log Out to Landing Page"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* 1. Mobile Top Bar (Left: More button, Right: Avatar & Name) */}
      <div className="md:hidden sticky top-0 z-40 bg-neutral-900/95 backdrop-blur-md border-b border-neutral-800 px-4 py-3 flex items-center justify-between">
        
        {/* Left: More button opening drawer */}
        <button
          id="mobile-drawer-toggle"
          onClick={() => setMobileDrawerOpen(true)}
          className="p-2 rounded-xl bg-neutral-800 text-neutral-200 hover:text-lime-400 hover:bg-neutral-750 transition-colors flex items-center gap-1.5"
          aria-label="Open Navigation Drawer"
        >
          <Menu className="w-5 h-5 text-lime-400" />
          <span className="text-xs font-bold text-white">Menu</span>
        </button>

        {/* Center: Brand */}
        <div 
          onClick={() => setActiveTab(activeDashboard === 'admin' ? 'properties' : 'tenant-portal')}
          className="flex items-center gap-2 cursor-pointer"
        >
          <div className="w-7 h-7 rounded-lg bg-lime-400 text-neutral-950 flex items-center justify-center font-bold">
            <Building2 className="w-4 h-4 stroke-[2.5]" />
          </div>
          <span className="text-sm font-black text-white">Bilo Properties</span>
        </div>

        {/* Right: Avatar showing initials/photo + name */}
        <div 
          onClick={() => setActiveTab('profile')}
          className="flex items-center gap-2 cursor-pointer group"
          title="View Profile"
        >
          <span className="text-xs font-bold text-neutral-200 group-hover:text-lime-400 transition-colors max-w-[80px] truncate hidden xs:inline">
            {currentUser?.displayName?.split(' ')[0] || 'Profile'}
          </span>
          {currentUser?.photoURL ? (
            <img 
              src={currentUser.photoURL} 
              alt={currentUser.displayName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-neutral-700"
            />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-lime-400/20 border border-lime-400/40 text-lime-400 font-bold text-xs flex items-center justify-center">
              {initials}
            </div>
          )}
        </div>
      </div>

      {/* 2. Mobile Drawer (Left slide-out) */}
      {mobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-neutral-950/80 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileDrawerOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="relative w-4/5 max-w-xs bg-neutral-900 border-r border-neutral-800 h-full z-10 flex flex-col shadow-2xl animate-in slide-in-from-left duration-200">
            <div className="absolute top-4 right-4 z-20">
              <button
                onClick={() => setMobileDrawerOpen(false)}
                className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {navContent}
          </div>
        </div>
      )}

      {/* 3. Desktop Fixed Sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 bg-neutral-900 border-r border-neutral-800 h-screen sticky top-0 flex-col">
        {navContent}
      </aside>
    </>
  );
};
