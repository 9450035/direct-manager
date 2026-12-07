import { useCallback, useEffect, useMemo, useState } from 'react';
import { LogOut, MessageCircle } from 'lucide-react';
import { useAuth, type AuthUser } from '@apta/pms-ui-auth';
import { WorkspaceUiProvider } from '@apta/pms-ui-core';
import { createWorkspaceUiConfig } from '@apta/pms-ui-host';
import { flattenMenus, type ComMenu, type ComModule } from '@apta/pms-ui-menus';
import { SETTINGS_USER_ACCESS, type SettingsUserAccessDialog } from '@apta/pms-ui-settings';
import { api } from './api';
import { MENUS_CHANGED, menuClient, SCREENS } from './menus';
import { UserAccessDialog } from './UserAccessDialog';

// Module level: the settings screens use the slot array as an effect dependency.
const USER_ACCESS: readonly SettingsUserAccessDialog[] = [UserAccessDialog];

interface Group {
  module: ComModule;
  menus: ComMenu[];
}

// shortcut: no react-router; add it when screens need their own URLs
export function Shell({ user }: { user: AuthUser }) {
  const { logout } = useAuth();
  const [modules, setModules] = useState<ComModule[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [key, setKey] = useState<string | null>(null);
  // bumped on every menu click, so clicking the open menu starts its screen afresh
  const [visit, setVisit] = useState(0);
  // Once per mount: a new sign-in unmounts the shell (login page in between), so the user never changes here.
  const [config] = useState(() => {
    const currentUser = { id: user.id, username: user.username };
    return createWorkspaceUiConfig({ http: api, currentUser: () => currentUser, slots: { [SETTINGS_USER_ACCESS]: USER_ACCESS } });
  });

  // Admins hold no grants but may open everything (the server's MenuGate lets them in); the others get their grants.
  const load = useCallback(() => {
    const request = user.admin ? menuClient.getAllModules() : menuClient.getAuthorizedModules({ username: user.username });
    request.then(
      (list) => {
        setModules(list);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, [user.admin, user.username]);

  useEffect(() => {
    load();
    window.addEventListener(MENUS_CHANGED, load);
    return () => window.removeEventListener(MENUS_CHANGED, load);
  }, [load]);

  const groups = useMemo<Group[]>(
    () =>
      (modules ?? [])
        .filter((m) => m.isActive !== false)
        .map((m) => ({ module: m, menus: flattenMenus([m]).filter((menu) => menu.onActionForm && SCREENS[menu.onActionForm]) }))
        .filter((g) => g.menus.length > 0),
    [modules],
  );
  const allMenus = groups.flatMap((g) => g.menus);
  // the chosen menu while it is still granted, else the first one
  const current = allMenus.find((m) => m.onActionForm === key) ?? allMenus[0];
  const home = () => {
    setKey(allMenus[0]?.onActionForm ?? null);
    setVisit((v) => v + 1);
  };

  return (
    <div className="dm-app">
      <nav className="dm-sidebar" aria-label="منوی اصلی">
        <div className="dm-brand">
          <span className="dm-brand-mark">
            <MessageCircle size={18} />
          </span>
          دایرکت
        </div>
        {groups.map(({ module, menus }) => (
          <div key={module.id} className="dm-group" role="group" aria-label={module.moduleNameFa}>
            <div className="dm-group-label">{module.moduleNameFa}</div>
            {menus.map((menu) => {
              const Icon = SCREENS[menu.onActionForm!].icon;
              const active = menu.id === current?.id;
              return (
                <button
                  key={menu.id}
                  type="button"
                  className="dm-item"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    setKey(menu.onActionForm!);
                    setVisit((v) => v + 1);
                  }}
                >
                  <Icon size={18} />
                  {menu.nameFa}
                </button>
              );
            })}
          </div>
        ))}
        <div className="dm-user-card">
          <div className="dm-user">
            <span className="dm-avatar">{user.username.slice(0, 1).toUpperCase()}</span>
            <div>
              <div className="dm-user-name">{user.username}</div>
              <div className="dm-user-role">{user.admin ? 'مدیر سامانه' : 'کاربر'}</div>
            </div>
          </div>
          <button type="button" className="dm-logout" onClick={() => void logout()}>
            <LogOut size={16} />
            خروج از حساب
          </button>
        </div>
      </nav>

      <main className="dm-main">
        <header className="dm-header">
          <div className="dm-greeting">سلام {user.username}</div>
          <h1 className="dm-title">{current?.nameFa ?? 'مدیریت دایرکت'}</h1>
        </header>
        {failed ? (
          <div className="dm-empty" role="alert">
            <p>بارگذاری منوها ممکن نشد.</p>
            <button type="button" className="btn-lunira-ghost" onClick={load}>
              تلاش دوباره
            </button>
          </div>
        ) : modules === null ? null : !current ? (
          <div className="dm-empty">
            <p>دسترسی‌ای برای شما تعریف نشده است. از مدیر سامانه بخواهید منوهای لازم را به شما بدهد.</p>
          </div>
        ) : (
          <WorkspaceUiProvider config={config}>
            <div className="dm-screen" key={`${current.onActionForm}-${visit}`}>
              {SCREENS[current.onActionForm!].render(home)}
            </div>
          </WorkspaceUiProvider>
        )}
      </main>
    </div>
  );
}
