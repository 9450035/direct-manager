import { useEffect, useMemo, useState } from 'react';
import { CheckSquare, ChevronDown, KeyRound, LayoutGrid, Save, ShieldCheck, Square, X } from 'lucide-react';
import { ResetPasswordPanel, useAuth } from '@apta/pms-ui-auth';
import { parseApiError } from '@apta/pms-ui-core';
import { flattenMenus, type ComMenu, type ComModule, type ComUsersMenuViewModel } from '@apta/pms-ui-menus';
import type { SettingsUserAccessDialog } from '@apta/pms-ui-settings';
import { MENUS_CHANGED, menuClient } from './menus';

/** Access levels of a menu grant (`com_users_menu.access_level`). */
const LEVELS = [
  { value: 1, label: 'مشاهده' },
  { value: 2, label: 'ویرایش' },
  { value: 3, label: 'مدیریت' },
] as const;

/** The menu that lets a user manage the others; taking it from yourself would lock you out of this screen. */
const MANAGE_KEY = 'Employees';

type Grants = Record<number, number>;

const fa = (n: number) => n.toLocaleString('fa-IR');

/** A module's menus in tree order, each with its depth for the indent. */
const menuRows = (mod: ComModule): { menu: ComMenu; depth: number }[] => {
  const rows: { menu: ComMenu; depth: number }[] = [];
  const walk = (menus: ComMenu[] | null | undefined, depth: number) => {
    for (const menu of menus ?? []) {
      rows.push({ menu, depth });
      walk(menu.children, depth + 1);
    }
  };
  walk(mod.comMenusList, 0);
  return rows;
};

const sameGrants = (a: Grants, b: Grants) => {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => b[Number(k)] === a[Number(k)]);
};

const toGrants = (rows: ComUsersMenuViewModel[]): Grants => {
  const out: Grants = {};
  for (const g of rows) {
    const id = g.menuId?.id;
    if (id != null) out[id] = Math.max(out[id] ?? 0, g.accessLevel);
  }
  return out;
};

/**
 * Access dialog of the settings module's user screen (slot `SETTINGS_USER_ACCESS`), ported from hospital's
 * HospitalUserAccessDialog: which menus the user may open and at what level (`com_users_menu`), and the sign-in
 * username and password through @apta/pms-ui-auth's ResetPasswordPanel. The sidebar shows exactly the granted menus.
 */
export const UserAccessDialog: SettingsUserAccessDialog = ({ isOpen, user, onClose, onSaved }) => {
  const { user: me } = useAuth();
  const userId = user?.id ?? 0;

  const [modules, setModules] = useState<ComModule[] | null>(null);
  const [saved, setSaved] = useState<Grants | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [edited, setEdited] = useState<Grants | null>(null);
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});
  const [credentialsOpen, setCredentialsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  // A fresh dialog for every user it opens on (state adjusted during render, not in an effect).
  const openedFor = isOpen ? userId : 0;
  const [shownFor, setShownFor] = useState(0);
  if (shownFor !== openedFor) {
    setShownFor(openedFor);
    setModules(null);
    setSaved(null);
    setLoadError(false);
    setEdited(null);
    setCollapsed({});
    setCredentialsOpen(false);
    setMessage(null);
  }

  // read on every opening, as pms's access modal does
  useEffect(() => {
    if (!openedFor) return;
    let live = true;
    Promise.all([menuClient.getAllModules(), menuClient.getUserMenuGrants(openedFor)]).then(
      ([all, grants]) => {
        if (!live) return;
        setModules(all.filter((m) => m.isActive !== false));
        setSaved(toGrants(grants));
      },
      () => live && setLoadError(true),
    );
    return () => {
      live = false;
    };
  }, [openedFor]);

  const allMenus = useMemo(() => flattenMenus(modules ?? []), [modules]);
  const keyOf = useMemo(() => new Map(allMenus.map((m) => [m.id, m.onActionForm ?? ''])), [allMenus]);

  if (!isOpen || !user) return null;

  const base = saved ?? {};
  const grants = edited ?? base;
  const dirty = edited !== null && !sameGrants(edited, base);
  const count = Object.keys(grants).length;
  const dropsOwnManage =
    userId === me?.id &&
    Object.keys(base).some((id) => keyOf.get(Number(id)) === MANAGE_KEY) &&
    !Object.keys(grants).some((id) => keyOf.get(Number(id)) === MANAGE_KEY);

  const update = (fn: (draft: Grants) => void) => {
    const next = { ...grants };
    fn(next);
    setEdited(next);
    setMessage(null);
  };
  const toggleMenu = (id: number) =>
    update((d) => {
      if (d[id]) delete d[id];
      else d[id] = 1;
    });
  const setLevel = (id: number, level: number) => update((d) => void (d[id] = level));
  const toggleModule = (mod: ComModule, on: boolean) =>
    update((d) => {
      for (const { menu } of menuRows(mod)) {
        if (on) d[menu.id] = d[menu.id] ?? 1;
        else delete d[menu.id];
      }
    });
  const setAll = (level: number | null) =>
    update((d) => {
      for (const menu of allMenus) {
        if (level === null) delete d[menu.id];
        else d[menu.id] = level;
      }
    });

  const save = async () => {
    setSaving(true);
    try {
      const rows = Object.entries(grants).map(([menuId, accessLevel]) => ({ userId, menuId: Number(menuId), accessLevel }));
      // as in pms: the rows replace the user's grants (POST /com-system-roles), an empty list is ignored there
      await menuClient.saveUserMenuGrants(rows);
      setSaved(grants);
      setEdited(null);
      setMessage({ tone: 'ok', text: 'دسترسی منوها ذخیره شد.' });
      onSaved();
      // the own sidebar, when editing yourself
      window.dispatchEvent(new Event(MENUS_CHANGED));
    } catch (err) {
      setMessage({ tone: 'error', text: parseApiError(err, 'ذخیره ممکن نشد.', 'fa').message });
    } finally {
      setSaving(false);
    }
  };

  const fullName = `${user.firstname ?? ''} ${user.lastname ?? ''}`.trim() || user.username || '';

  return (
    <div className="dm-dialog-backdrop" dir="rtl" role="dialog" aria-modal="true" aria-labelledby="user-access-title" onClick={onClose}>
      <div className="dm-dialog" onClick={(e) => e.stopPropagation()}>
        <header className="dm-dialog-head">
          <div>
            <h2 id="user-access-title" className="dm-dialog-title">
              <ShieldCheck size={20} />
              دسترسی {fullName}
            </h2>
            {user.username && <p className="dm-muted">نام کاربری: {user.username}</p>}
          </div>
          <button type="button" className="dm-icon-btn" onClick={onClose} aria-label="بستن">
            <X size={20} />
          </button>
        </header>

        <div className="dm-dialog-body">
          {message && (
            <p role="status" className={message.tone === 'ok' ? 'dm-note dm-note-ok' : 'dm-note dm-note-error'}>
              {message.text}
            </p>
          )}

          {loadError ? (
            <p className="dm-note dm-note-error">بارگذاری دسترسی‌های کاربر ممکن نشد.</p>
          ) : modules === null || saved === null ? (
            <p className="dm-muted">در حال بارگذاری…</p>
          ) : (
            <>
              <section aria-labelledby="user-access-menus" className="dm-access-section">
                <div className="dm-access-top">
                  <div>
                    <h3 id="user-access-menus" className="dm-access-heading">
                      <LayoutGrid size={16} />
                      دسترسی به ماژول‌ها و منوها
                      <span className="dm-muted">
                        ({fa(count)} از {fa(allMenus.length)})
                      </span>
                    </h3>
                    <p className="dm-muted">کاربر در منوی کناری فقط منوهای انتخاب‌شده را می‌بیند.</p>
                  </div>
                  <div className="dm-chip-row" role="group" aria-label="تعیین سطح همه منوها">
                    {LEVELS.map((l) => (
                      <button key={l.value} type="button" className="dm-chip" onClick={() => setAll(l.value)}>
                        همه: {l.label}
                      </button>
                    ))}
                    <button type="button" className="dm-chip dm-chip-danger" onClick={() => setAll(null)}>
                      حذف همه
                    </button>
                  </div>
                </div>

                {modules.length === 0 ? (
                  <p className="dm-muted">هیچ ماژول فعالی تعریف نشده است.</p>
                ) : (
                  <ul className="dm-access-modules">
                    {modules.map((mod) => {
                      const rows = menuRows(mod);
                      const granted = rows.filter(({ menu }) => grants[menu.id]).length;
                      const all = rows.length > 0 && granted === rows.length;
                      const open = !collapsed[mod.id];
                      return (
                        <li key={mod.id} className="dm-access-module">
                          <div className="dm-access-module-head">
                            <button
                              type="button"
                              className="dm-icon-btn dm-accent"
                              onClick={() => toggleModule(mod, !all)}
                              aria-pressed={all}
                              aria-label={`${all ? 'حذف' : 'انتخاب'} همه منوهای ${mod.moduleNameFa}`}
                              disabled={rows.length === 0}
                            >
                              {all ? <CheckSquare size={20} /> : <Square size={20} />}
                            </button>
                            <button
                              type="button"
                              className="dm-access-module-toggle"
                              onClick={() => setCollapsed((c) => ({ ...c, [mod.id]: open }))}
                              aria-expanded={open}
                            >
                              <span>{mod.moduleNameFa}</span>
                              <span className={granted > 0 ? 'dm-count dm-count-on' : 'dm-count'}>
                                {fa(granted)}/{fa(rows.length)}
                              </span>
                              <ChevronDown size={16} className={open ? 'dm-rotate' : undefined} />
                            </button>
                          </div>
                          {open && rows.length > 0 && (
                            <ul className="dm-access-menus">
                              {rows.map(({ menu, depth }) => {
                                const level = grants[menu.id] ?? 0;
                                return (
                                  <li key={menu.id} className="dm-access-menu" style={{ paddingInlineStart: `${0.25 + depth * 1.25}rem` }}>
                                    <label className="dm-access-check">
                                      <input type="checkbox" checked={level > 0} onChange={() => toggleMenu(menu.id)} />
                                      <span className={level > 0 ? undefined : 'dm-muted'}>{menu.nameFa}</span>
                                    </label>
                                    <div className="dm-segment" role="radiogroup" aria-label={`سطح دسترسی ${menu.nameFa}`}>
                                      {LEVELS.map((l) => (
                                        <button
                                          key={l.value}
                                          type="button"
                                          role="radio"
                                          aria-checked={level === l.value}
                                          className={level > 0 ? undefined : 'dm-segment-off'}
                                          onClick={() => setLevel(menu.id, l.value)}
                                        >
                                          {l.label}
                                        </button>
                                      ))}
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {dropsOwnManage && (
                  <p className="dm-note dm-note-error">
                    منوی «مدیریت کارکنان» را نمی‌توانید از خودتان بگیرید؛ دیگر به این صفحه دسترسی نخواهید داشت.
                  </p>
                )}
              </section>

              <section className="dm-access-module" aria-labelledby="user-access-credentials">
                <button
                  type="button"
                  className="dm-access-module-toggle dm-access-credentials"
                  onClick={() => setCredentialsOpen((o) => !o)}
                  aria-expanded={credentialsOpen}
                >
                  <KeyRound size={16} />
                  <span id="user-access-credentials">نام کاربری و کلمه عبور ورود</span>
                  <ChevronDown size={16} className={credentialsOpen ? 'dm-rotate' : undefined} />
                </button>
                {credentialsOpen && (
                  <div className="dm-access-credentials-body">
                    <ResetPasswordPanel userId={user.id} username={user.username} language="fa" onUsernameChanged={() => onSaved()} />
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        {dirty && (
          <footer className="dm-dialog-foot">
            <button type="button" className="btn-lunira-ghost" onClick={() => setEdited(null)}>
              انصراف از تغییرات
            </button>
            <button type="button" className="btn-lunira-primary" onClick={() => void save()} disabled={saving || dropsOwnManage}>
              <Save size={16} />
              {saving ? 'در حال ذخیره…' : 'ذخیره دسترسی منوها'}
            </button>
          </footer>
        )}
      </div>
    </div>
  );
};
