import React from 'react';
import { motion } from 'motion/react';
import { ChevronsLeft, ChevronsRight, LogOut } from 'lucide-react';

export interface SidebarNavItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
}

interface AnimatedSidebarProps {
  items: SidebarNavItem[];
  activeKey: string;
  onSelect: (key: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  profileName: string;
  subtitle?: string;
  demoMode?: boolean;
  onSignOut: () => void;
}

export function AnimatedSidebar({
  items,
  activeKey,
  onSelect,
  collapsed,
  onToggleCollapse,
  profileName,
  subtitle = 'Kişisel Finans',
  demoMode,
  onSignOut,
}: AnimatedSidebarProps) {
  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 76 : 248 }}
      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      className="w-full lg:w-auto shrink-0 border-b lg:border-b-0 lg:border-r p-3.5 flex lg:flex-col justify-between gap-4 overflow-hidden"
      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
    >
      <div className="flex lg:flex-col gap-4 w-full">
        {/* Brand + Collapse Button */}
        <div
          className={`flex items-center justify-between gap-2 ${
            collapsed ? 'lg:flex-col lg:justify-center lg:gap-2.5 px-0' : 'px-1'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-xs shrink-0"
              style={{
                backgroundColor: 'var(--gold-soft)',
                color: 'var(--gold)',
                border: '1px solid var(--gold-border)',
              }}
            >
              Au
            </div>
            {!collapsed ? (
              <div className="min-w-0">
                <div className="text-sm font-extrabold tracking-tight truncate">Aurum</div>
                <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                  {profileName || subtitle}
                </div>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            className={`hidden lg:flex ${
              collapsed ? 'w-9 h-7' : 'w-7 h-7'
            } rounded-lg items-center justify-center cursor-pointer shrink-0 transition`}
            style={{ backgroundColor: 'var(--surface2)', color: 'var(--muted)' }}
            title={collapsed ? 'Menüyü genişlet' : 'Menüyü daralt'}
            aria-label={collapsed ? 'Menüyü genişlet' : 'Menüyü daralt'}
          >
            {collapsed ? <ChevronsRight size={14} /> : <ChevronsLeft size={14} />}
          </button>
        </div>

        {/* Navigation Links with layoutId spring indicator */}
        <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
          {items.map((item) => {
            const active = activeKey === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelect(item.key)}
                title={collapsed ? item.label : undefined}
                className={`relative flex items-center ${collapsed ? 'lg:justify-center' : 'justify-between'} gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors`}
                style={{
                  color: active ? 'var(--gold)' : 'var(--muted)',
                }}
              >
                {active ? (
                  <motion.div
                    layoutId="activeNavPill"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-0 rounded-xl pointer-events-none"
                    style={{
                      backgroundColor: 'var(--gold-soft)',
                      border: '1px solid var(--gold-border)',
                    }}
                  />
                ) : null}
                <span className="relative z-10 flex items-center gap-2.5">
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed ? <span>{item.label}</span> : null}
                </span>
                {!collapsed && item.badge !== undefined && item.badge !== 0 ? (
                  <span
                    className="relative z-10 px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular"
                    style={{ backgroundColor: 'var(--surface2)', color: 'var(--gold)' }}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Sign Out */}
      <div className="hidden lg:flex flex-col gap-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
        <button
          type="button"
          onClick={onSignOut}
          title={collapsed ? (demoMode ? 'Önizlemeden Çık' : 'Çıkış Yap') : undefined}
          className={`flex items-center ${collapsed ? 'justify-center' : ''} gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer`}
          style={{ color: 'var(--neg)', backgroundColor: 'var(--neg-soft)' }}
        >
          <LogOut size={15} className="shrink-0" />
          {!collapsed ? <span>{demoMode ? 'Önizlemeden Çık' : 'Çıkış Yap'}</span> : null}
        </button>
      </div>
    </motion.aside>
  );
}
