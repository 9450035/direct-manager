import type { CSSProperties } from 'react';
import { ChangePasswordForm, LoginFields, useAuth, useLoginForm } from '@apta/pms-ui-auth';

const cardStyle: CSSProperties = { maxWidth: 380, margin: '10vh auto', padding: 24 };

/** Sign-in with captcha (LoginFields draws CaptchaField), then the forced password change when the server asks for it. */
export function LoginPage() {
  const { mustChangePassword, logout } = useAuth();
  const form = useLoginForm();

  if (mustChangePassword) {
    return (
      <div style={cardStyle}>
        <h1>تغییر کلمه عبور الزامی است</h1>
        <ChangePasswordForm forced onCancel={() => void logout()} labels={{ cancel: 'خروج' }} />
      </div>
    );
  }

  return (
    <div style={cardStyle}>
      <h1>مدیریت دایرکت</h1>
      <form onSubmit={form.submit} noValidate>
        <LoginFields form={form} captchaImagePosition="end" idPrefix="login" />
        <button type="submit" className="btn-lunira-primary" disabled={form.submitting} style={{ width: '100%', marginTop: 12 }}>
          {form.submitting ? 'در حال ورود…' : 'ورود'}
        </button>
      </form>
    </div>
  );
}
