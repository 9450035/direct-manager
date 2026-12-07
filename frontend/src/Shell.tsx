import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, LogOut, Menu, MessageCircle, X } from 'lucide-react';
import { useAuth, type AuthUser } from '@apta/pms-ui-auth';
import { WorkspaceUiProvider } from '@apta/pms-ui-core';
import { createWorkspaceUiConfig } from '@apta/pms-ui-host';
import { flattenMenus, type ComMenu, type ComModule } from '@apta/pms-ui-menus';
import { SETTINGS_USER_ACCESS, type SettingsUserAccessDialog } from '@apta/pms-ui-settings';
import { api } from './api';
import { MENUS_CHANGED, menuClient, SCREENS, sortModules } from './menus';
import { UserAccessDialog } from './UserAccessDialog';

// Module level: the settings screens use the slot array as an effect dependency.
const USER_ACCESS: readonly SettingsUserAccessDialog[] = [UserAccessDialog];

interface Group {
  module: ComModule;
  menus: ComMenu[];
}

type OpenGroups = Record<number, boolean>;

const storageKey = (username: string) => `dm.sidebar.${username}`;

const readOpen = (username: string): OpenGroups | null => {
  try {
    const raw = localStorage.getItem(storageKey(username));
    return raw ? (JSON.parse(raw) as OpenGroups) : null;
  } catch {
    return null;
  }
};

// shortcut: no react-router; add it when screens need their own URLs
export function Shell({ user }: { user: AuthUser }) {
  const { logout } = useAuth();
  const [modules, setModules] = useState<ComModule[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [key, setKey] = useState<string | null>(null);
  // bumped on every menu click, so clicking the open menu starts its screen afresh
  const [visit, setVisit] = useState(0);
  // module groups the user opened or closed (remembered per user in this browser)
  const [open, setOpen] = useState<OpenGroups>(() => readOpen(user.username) ?? {});
  // phone drawer
  const [drawer, setDrawer] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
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
      sortModules(modules ?? [])
        .map((m) => ({ module: m, menus: flattenMenus([m]).filter((menu) => menu.onActionForm && SCREENS[menu.onActionForm]) }))
        .filter((g) => g.menus.length > 0),
    [modules],
  );
  const allMenus = groups.flatMap((g) => g.menus);
  // the chosen menu while it is still granted, else the first one
  const current = allMenus.find((m) => m.onActionForm === key) ?? allMenus[0];
  const currentGroup = groups.find((g) => g.menus.includes(current!))?.module.id;
  // a group the user never toggled is open only while it holds the current page
  const isOpen = (id: number) => open[id] ?? id === currentGroup;

  const saveOpen = (next: OpenGroups) => {
    setOpen(next);
    try {
      localStorage.setItem(storageKey(user.username), JSON.stringify(next));
    } catch {
      // private mode or full storage: the choice just isn't remembered
    }
  };
  const toggleGroup = (id: number) => saveOpen({ ...open, [id]: !isOpen(id) });

  const choose = (menuKey: string | null) => {
    // the chosen page's group stays open, so the current page is always visible in the sidebar
    const group = groups.find((g) => g.menus.some((m) => m.onActionForm === menuKey))?.module.id;
    if (group != null && !isOpen(group)) saveOpen({ ...open, [group]: true });
    setKey(menuKey);
    setVisit((v) => v + 1);
    setDrawer(false);
  };
  const home = () => choose(allMenus[0]?.onActionForm ?? null);

  // Drawer: Escape closes it, focus moves in and back, and the page behind does not scroll.
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    document.addEventListener('keydown', onKey);
    document.body.classList.add('dm-no-scroll');
    sidebar.current?.querySelector<HTMLElement>('button')?.focus();
    const button = menuButton.current;
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('dm-no-scroll');
      button?.focus();
    };
  }, [drawer]);

  const title = current?.nameFa ?? 'مدیریت دایرکت';

  return (
    <div className="dm-app">
      <header className="dm-topbar">
        <button
          ref={menuButton}
          type="button"
          className="dm-icon-btn"
          aria-label="منو"
          aria-expanded={drawer}
          aria-controls="dm-sidebar"
          onClick={() => setDrawer(true)}
        >
          <Menu size={22} />
        </button>
        <span className="dm-topbar-title">{title}</span>
        <span className="dm-brand-mark" aria-hidden="true">
          <MessageCircle size={18} />
        </span>
      </header>

      {drawer && <div className="dm-backdrop" onClick={() => setDrawer(false)} aria-hidden="true" />}

      <nav ref={sidebar} id="dm-sidebar" className={drawer ? 'dm-sidebar dm-sidebar-open' : 'dm-sidebar'} aria-label="منوی اصلی">
        <div className="dm-brand">
          <span className="dm-brand-mark">
            <MessageCircle size={18} />
          </span>
          دایرکت
          <button type="button" className="dm-icon-btn dm-drawer-close" aria-label="بستن منو" onClick={() => setDrawer(false)}>
            <X size={20} />
          </button>
        </div>
        {groups.map(({ module, menus }) => {
          const expanded = isOpen(module.id);
          const listId = `dm-group-${module.id}`;
          return (
            <div key={module.id} className="dm-group">
              <button
                type="button"
                className="dm-group-toggle"
                aria-expanded={expanded}
                aria-controls={listId}
                onClick={() => toggleGroup(module.id)}
              >
                {module.moduleNameFa}
                <ChevronDown size={16} className={expanded ? 'dm-rotate' : undefined} />
              </button>
              <div id={listId} className="dm-group-menus" hidden={!expanded}>
                {menus.map((menu) => {
                  const Icon = SCREENS[menu.onActionForm!].icon;
                  return (
                    <button
                      key={menu.id}
                      type="button"
                      className="dm-item"
                      aria-current={menu.id === current?.id ? 'page' : undefined}
                      onClick={() => choose(menu.onActionForm!)}
                    >
                      <Icon size={18} />
                      {menu.nameFa}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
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
          <h1 className="dm-title">{title}</h1>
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
            {/* pms-module: the scope of pms-ui-core's phone layout (responsive.css) */}
            <div className="dm-screen pms-module" key={`${current.onActionForm}-${visit}`}>
              {SCREENS[current.onActionForm!].render(home)}
            </div>
          </WorkspaceUiProvider>
        )}
      </main>
    </div>
  );
}
