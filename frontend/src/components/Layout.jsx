import { useEffect, useState } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Pin,
  LayoutGrid,
  Bookmark,
  CalendarDays,
  Bell,
  Settings,
  Plus,
  LogOut,
  Menu,
  Moon,
  Sun,
  KeyRound,
} from 'lucide-react';
import { setUser } from '../redux/store';
import api from '../api/axios';
import { action, Field, Modal } from './Common';

export default function Layout({ organizations, reload, tick, unread }) {
  const user = useSelector((state) => state.auth.user);
  const [mobile, setMobile] = useState(false);
  const [modal, setModal] = useState('');
  const [form, setForm] = useState({ name: '', description: '', inviteCode: '' });
  const [busy, setBusy] = useState(false);
  const [dark, setDark] = useState(localStorage.getItem('pinit-theme') === 'dark');
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  useEffect(() => {
    setMobile(false);
  }, [location.pathname]);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('pinit-theme', dark ? 'dark' : 'light');
  }, [dark]);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const result = await action(
      () => api.post(modal === 'create' ? '/organizations' : '/organizations/join', form),
      modal === 'create' ? 'Workspace created' : 'Workspace joined'
    );
    setBusy(false);
    if (result) {
      setModal('');
      reload();
      navigate('/organization/' + result.data.data.id);
    }
  }
  const open = (type) => {
    setForm({ name: '', description: '', inviteCode: '' });
    setModal(type);
  };
  const nav = [
    [LayoutGrid, 'Overview', '/'],
    [Bookmark, 'Saved notices', '/saved'],
    [CalendarDays, 'Deadlines & reminders', '/calendar'],
    [Bell, 'Notifications', '/notifications'],
    [Settings, 'Profile', '/profile'],
  ];
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[252px_minmax(0,1fr)]">
      {mobile && (
        <button
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          aria-label="Close menu"
          onClick={() => setMobile(false)}
        />
      )}
      <aside
        className={`panel fixed inset-y-0 left-0 z-40 flex w-[252px] flex-col border-r border-slate-200 bg-white p-4 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${mobile ? 'translate-x-0' : '-translate-x-full invisible lg:visible'}`}
      >
        <Link to="/" className="mb-8 flex items-center gap-2.5 px-2 text-xl font-bold text-slate-900">
          <span className="rounded-xl bg-indigo-600 p-2 text-white">
            <Pin size={19} />
          </span>{' '}
          PinIt
        </Link>
        <nav className="space-y-1">
          {nav.map(([Icon, label, path]) => (
            <NavLink key={path} to={path} end={path === '/'} className="nav-link">
              <Icon size={19} />
              <span className="flex-1">{label}</span>
              {label === 'Notifications' && unread > 0 && <span className="badge">{unread}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="mb-2 mt-8 flex items-center justify-between px-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Workspaces</span>
          <button aria-label="Create workspace" className="icon-btn p-1" onClick={() => open('create')}>
            <Plus size={16} />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-1 overflow-auto">
          {organizations.map((org) => (
            <NavLink key={org.id} to={'/organization/' + org.id} className="nav-link">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-xs font-bold text-indigo-700">
                {org.name.slice(0, 2).toUpperCase()}
              </span>
              <span className="truncate">{org.name}</span>
            </NavLink>
          ))}
          <button className="nav-link w-full" onClick={() => open('join')}>
            <KeyRound size={18} /> Join workspace
          </button>
        </div>
        <div className="mt-4 border-t border-slate-200 pt-4">
          <div className="flex items-center gap-3 px-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
              {user.name?.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
          <button
            className="nav-link mt-2 w-full"
            onClick={async () => {
              const result = await action(() => api.post('/auth/logout'));
              if (result) dispatch(setUser(null));
            }}
          >
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="panel sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-7">
          <div className="flex items-center gap-3">
            <button className="icon-btn lg:hidden" aria-label="Open menu" onClick={() => setMobile(true)}>
              <Menu size={22} />
            </button>
            <span className="text-sm font-medium text-slate-500">Your notice board</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              className="icon-btn"
              aria-label={dark ? 'Light mode' : 'Dark mode'}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <Link className="icon-btn relative" aria-label="Notifications" to="/notifications">
              <Bell size={20} />
              {unread > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-indigo-600" />}
            </Link>
            <button className="btn btn-primary ml-2" onClick={() => open('create')}>
              <Plus size={17} />
              <span className="hidden sm:inline">Workspace</span>
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-7 sm:py-8">
          <Outlet context={{ organizations, reload, tick, open }} />
        </main>
      </div>
      {modal && (
        <Modal
          title={modal === 'create' ? 'Create workspace' : 'Join workspace'}
          onClose={() => setModal('')}
        >
          <form onSubmit={submit} className="space-y-4">
            {modal === 'create' ? (
              <>
                <Field label="Workspace name">
                  <input
                    className="field"
                    required
                    maxLength={100}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </Field>
                <Field label="Description">
                  <textarea
                    className="field"
                    rows="3"
                    maxLength={1000}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </Field>
              </>
            ) : (
              <Field label="Invite code">
                <input
                  className="field uppercase"
                  required
                  maxLength={32}
                  value={form.inviteCode}
                  onChange={(e) => setForm({ ...form, inviteCode: e.target.value })}
                />
              </Field>
            )}
            <button className="btn btn-primary w-full" disabled={busy}>
              {busy ? 'Please wait…' : modal === 'create' ? 'Create workspace' : 'Join workspace'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
