import { useAuth } from '@apta/pms-ui-auth';
import { LoginPage } from './LoginPage';
import { Shell } from './Shell';

export function App() {
  const { status, user, mustChangePassword, logout } = useAuth();

  if (status === 'loading') return null;
  if (status !== 'authenticated' || !user || mustChangePassword) return <LoginPage />;
  // Admins only (no menus module); the server enforces it too.
  if (!user.admin) {
    return (
      <div style={{ padding: 32, textAlign: 'center' }}>
        <p>فقط مدیران سامانه به این بخش دسترسی دارند.</p>
        <button type="button" className="btn-lunira-ghost" onClick={() => void logout()}>
          خروج
        </button>
      </div>
    );
  }
  return <Shell user={user} />;
}
