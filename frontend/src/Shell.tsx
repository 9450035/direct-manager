import { useState } from 'react';
import { LogOut, Users } from 'lucide-react';
import { useAuth, type AuthUser } from '@apta/pms-ui-auth';
import { WorkspaceUiProvider } from '@apta/pms-ui-core';
import { createWorkspaceUiConfig } from '@apta/pms-ui-host';
import { DIRECT_MENU, DirectModuleContainer } from '@apta/pms-ui-direct';
import { ComUsersModule } from '@apta/pms-ui-settings';
import { api } from './api';

const USERS_KEY = 'com_users';
const HOME_KEY = DIRECT_MENU.items[0].key;
const MENU = [...DIRECT_MENU.items, { key: USERS_KEY, label: 'کاربران', icon: Users }];

// shortcut: no react-router; add it when a second module needs URLs
export function Shell({ user }: { user: AuthUser }) {
  const { logout } = useAuth();
  const [key, setKey] = useState(HOME_KEY);
  // Once per mount: a new sign-in unmounts the shell (login page in between), so the user never changes here.
  const [config] = useState(() => {
    const currentUser = { id: user.id, username: user.username };
    return createWorkspaceUiConfig({ http: api, currentUser: () => currentUser });
  });
  const back = () => setKey(HOME_KEY);

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <nav style={{ width: 220, padding: 12, borderInlineEnd: '1px solid #ddd', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {MENU.map(({ key: itemKey, label, icon: Icon }) => (
          <button
            key={itemKey}
            type="button"
            className={itemKey === key ? 'btn-lunira-primary' : 'btn-lunira-ghost'}
            aria-current={itemKey === key ? 'page' : undefined}
            onClick={() => setKey(itemKey)}
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
          >
            {Icon && <Icon size={18} />}
            {label}
          </button>
        ))}
        <button type="button" className="btn-lunira-ghost" onClick={() => void logout()} style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
          <LogOut size={18} />
          خروج ({user.username})
        </button>
      </nav>
      <main style={{ flex: 1, minWidth: 0 }}>
        <WorkspaceUiProvider config={config}>
          {key === USERS_KEY ? (
            <ComUsersModule language="fa" onBackToDashboard={back} />
          ) : (
            <DirectModuleContainer initialTab={key} onBackToDashboard={back} />
          )}
        </WorkspaceUiProvider>
      </main>
    </div>
  );
}
