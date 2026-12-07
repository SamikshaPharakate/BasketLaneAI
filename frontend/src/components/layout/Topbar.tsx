import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Menu, Moon, RefreshCw, ShieldAlert, Sun } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/context/AppStoreContext';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

interface TopbarProps {
  onOpenSidebar: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ onOpenSidebar }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { refreshData, isLoadingData, systemHealth } = useAppStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="violet">Modular AI v2</Badge>
          <span>Human-in-the-loop refunds & prompt guard enabled</span>
          {user?.role === 'admin' && systemHealth && (
            <Badge variant={systemHealth.database === 'connected' ? 'success' : 'warning'}>
              API {systemHealth.status} · DB {systemHealth.database ?? 'ok'}
            </Badge>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => refreshData(false)}
          disabled={isLoadingData}
          title="Sync workspace data"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoadingData ? 'animate-spin' : ''}`} />
          <span className="hidden md:inline">Sync</span>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => refreshData(true)}
          title="Simulate API error state"
          aria-label="Simulate API error state"
        >
          <ShieldAlert className="h-4 w-4 text-muted-foreground" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        <div className="mx-1 hidden h-6 w-px bg-border sm:block" />

        {user && (
          <div className="flex items-center gap-2.5">
            <Avatar initials={user.avatarInitials} />
            <div className="hidden text-left md:block">
              <p className="text-xs font-semibold leading-none text-foreground">{user.name}</p>
              <p className="mt-1 text-[11px] capitalize text-muted-foreground">
                {user.role === 'admin' ? 'Administrator' : 'Support Agent'}
              </p>
            </div>
            <Button variant="ghost" size="icon" onClick={handleLogout} title="Sign out" aria-label="Sign out">
              <LogOut className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
        )}
      </div>
    </header>
  );
};
