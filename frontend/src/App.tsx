import { useAuth } from '@apta/pms-ui-auth';
import { LoginPage } from './LoginPage';
import { Shell } from './Shell';

export function App() {
  const { status, user, mustChangePassword } = useAuth();

  if (status === 'loading') return null;
  if (status !== 'authenticated' || !user || mustChangePassword) return <LoginPage />;
  // Which menus a user sees is up to their grants (menus module); the server enforces the same.
  return <Shell user={user} />;
}
