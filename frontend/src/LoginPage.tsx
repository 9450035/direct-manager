import type { ReactNode } from 'react';
import { MessageCircle } from 'lucide-react';
import { ChangePasswordForm, LoginFields, useAuth, useLoginForm } from '@apta/pms-ui-auth';

function LoginCard({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="dm-login">
      <div className="dm-login-card">
        <div className="dm-brand">
          <span className="dm-brand-mark">
            <MessageCircle size={18} />
          </span>
          دایرکت
        </div>
        <h1 className="dm-login-title">{title}</h1>
        <p className="dm-login-hint">{hint}</p>
        {children}
      </div>
    </div>
  );
}

/** Sign-in with captcha (LoginFields draws CaptchaField), then the forced password change when the server asks for it. */
export function LoginPage() {
  const { mustChangePassword, logout } = useAuth();
  const form = useLoginForm();

  if (mustChangePassword) {
    return (
      <LoginCard title="تغییر کلمه عبور" hint="پیش از ادامه، کلمه عبور تازه‌ای انتخاب کنید.">
        <ChangePasswordForm forced onCancel={() => void logout()} labels={{ cancel: 'خروج' }} />
      </LoginCard>
    );
  }

  return (
    <LoginCard title="ورود" hint="برای ورود به مدیریت دایرکت، نام کاربری و کلمه عبور خود را وارد کنید.">
      <form onSubmit={form.submit} noValidate>
        <LoginFields form={form} captchaImagePosition="end" idPrefix="login" />
        <button type="submit" className="btn-lunira-primary dm-login-submit" disabled={form.submitting}>
          {form.submitting ? 'در حال ورود…' : 'ورود'}
        </button>
      </form>
    </LoginCard>
  );
}
