import type { ReactNode } from 'react';
import { BarChart3, Inbox, Network, Send, SlidersHorizontal, Users, type LucideIcon } from 'lucide-react';
import { createMenuClient } from '@apta/pms-ui-menus';
import { DirectModuleContainer } from '@apta/pms-ui-direct';
import { ComOrgChartModule, ComUsersModule } from '@apta/pms-ui-settings';
import { api } from './api';

/** The menus module's endpoints (`/api/v1/modules`, `/api/v1/com-system-roles`). */
export const menuClient = createMenuClient({ http: api });

/** Fired after a user's grants change, so the sidebar reloads (the access dialog lives in the settings screens). */
export const MENUS_CHANGED = 'dm:menus-changed';

interface Screen {
  icon: LucideIcon;
  render: (back: () => void) => ReactNode;
}

const direct = (tab: string, icon: LucideIcon): Screen => ({
  icon,
  render: (back) => <DirectModuleContainer initialTab={tab} onBackToDashboard={back} />,
});

/**
 * Menu key (`com_menus.on_action_form`, as in hospital) to the screen it opens. A granted menu whose key is not here is
 * not shown.
 */
export const SCREENS: Record<string, Screen> = {
  DirectInbox: direct('DirectInbox', Inbox),
  DirectAccounts: direct('DirectAccounts', SlidersHorizontal),
  DirectStats: direct('DirectStats', BarChart3),
  DirectPublish: direct('DirectPublish', Send),
  OrgCharts: { icon: Network, render: (back) => <ComOrgChartModule language="fa" onBackToDashboard={back} /> },
  Employees: { icon: Users, render: (back) => <ComUsersModule language="fa" onBackToDashboard={back} /> },
};
