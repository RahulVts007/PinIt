import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Plus, Check, Trash2, ChevronLeft, ChevronRight, Bell, KeyRound } from 'lucide-react';
import api, { errorMessage } from '../api/axios';
import { setUser } from '../redux/store';
import {
  action,
  Empty,
  ErrorState,
  Field,
  Loading,
  Modal,
  Pagination,
  formatDate,
  iso,
} from '../components/Common';
import { NoticeCard } from '../components/Notices';

export function Saved() {
  const { tick } = useOutletContext();
  const [posts, setPosts] = useState([]),
    [page, setPage] = useState(1),
    [error, setError] = useState(''),
    [loadedPage, setLoadedPage] = useState(null),
    [revision, setRevision] = useState(0);
  const loading = loadedPage !== page;
  const load = () => setRevision((n) => n + 1);
  useEffect(() => {
    let active = true;
    async function fetchSaved() {
      try {
        const { data } = await api.get('/posts/search', { params: { saved: true, page } });
        if (active) {
          setPosts(data.data);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(errorMessage(err));
          if (loadedPage !== page || [403, 404].includes(err.response?.status)) setPosts([]);
        }
      } finally {
        if (active) setLoadedPage(page);
      }
    }
    fetchSaved();
    return () => {
      active = false;
    };
  }, [page, tick, revision]);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="heading">Saved notices</h1>
        <p className="muted mt-1">Your private collection of important notices.</p>
      </div>
      {error && <ErrorState message={error} retry={load} />}
      {loading ? (
        <Loading />
      ) : posts.length === 0 ? (
        <Empty title="Nothing saved yet">Bookmark a notice to find it here later.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {posts.map((post) => (
            <NoticeCard key={post.id} post={post} reload={load} />
          ))}
        </div>
      )}
      <Pagination page={page} setPage={setPage} length={posts.length} />
    </div>
  );
}

export function Calendar() {
  const { organizations, tick } = useOutletContext();
  const [reminders, setReminders] = useState([]),
    [posts, setPosts] = useState([]),
    [page, setPage] = useState(1),
    [postPage, setPostPage] = useState(1),
    [error, setError] = useState('');
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [modal, setModal] = useState(false),
    [form, setForm] = useState({ organizationId: '', title: '', dueDate: '' });
  const [events, setEvents] = useState([]),
    [calendarTruncated, setCalendarTruncated] = useState(false),
    [calendarRevision, setCalendarRevision] = useState(0);
  useEffect(() => {
    let active = true;
    const to = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    api
      .get('/reminders/calendar', { params: { from: month.toISOString(), to: to.toISOString() } })
      .then(({ data }) => {
        if (active) {
          setEvents(data.data.map((e) => ({ ...e, date: e.dueDate })));
          setCalendarTruncated(data.truncated);
        }
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [month, tick, calendarRevision]);
  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([
        api.get('/reminders', { params: { page } }),
        api.get('/posts/search', { params: { upcoming: true, page: postPage } }),
      ]);
      setReminders(a.data.data);
      setPosts(b.data.data);
      setError('');
      setCalendarRevision((n) => n + 1);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [page, postPage]);
  useEffect(() => {
    load();
  }, [tick, load]);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(),
    first = month.getDay();
  const move = (delta) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="heading">Deadlines & reminders</h1>
          <p className="muted mt-1">Track upcoming notices and your own reminders.</p>
        </div>
        <button
          className="btn btn-primary"
          disabled={!organizations.length}
          onClick={() => {
            setForm({ organizationId: organizations[0]?.id || '', title: '', dueDate: '' });
            setModal(true);
          }}
        >
          <Plus size={17} /> Reminder
        </button>
      </div>
      {error && <ErrorState message={error} retry={load} />}
      <section className="card">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">
            {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </h2>
          <div className="flex gap-2">
            <button aria-label="Previous month" className="icon-btn" onClick={() => move(-1)}>
              <ChevronLeft size={19} />
            </button>
            <button aria-label="Next month" className="icon-btn" onClick={() => move(1)}>
              <ChevronRight size={19} />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <p key={day} className="muted text-center text-xs">
              {day}
            </p>
          ))}
          {Array.from({ length: first }, (_, i) => (
            <div key={'blank' + i} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const day = i + 1,
              items = events.filter((e) => {
                const d = new Date(e.date);
                return (
                  d.getDate() === day &&
                  d.getMonth() === month.getMonth() &&
                  d.getFullYear() === month.getFullYear()
                );
              });
            return (
              <div key={day} className="min-h-14 rounded-md border border-slate-200 p-1.5 sm:min-h-20">
                <span className="text-xs font-semibold">{day}</span>
                {items.slice(0, 2).map((e) => (
                  <Link
                    key={e.id}
                    title={e.title}
                    to={'/organization/' + e.organizationId}
                    className="mt-1 block truncate rounded bg-indigo-100 px-1 py-0.5 text-[10px] text-indigo-700"
                  >
                    {e.title}
                  </Link>
                ))}
                {items.length > 2 && <span className="text-xs text-slate-500">+{items.length - 2}</span>}
              </div>
            );
          })}
        </div>
        {calendarTruncated && (
          <p className="muted mt-3 text-xs">More than 500 events; calendar results are limited.</p>
        )}
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 font-semibold">Upcoming deadlines</h2>
          {posts.length === 0 ? (
            <p className="muted">No upcoming deadlines.</p>
          ) : (
            posts.map((p) => (
              <Link
                key={p.id}
                to={'/organization/' + p.organizationId}
                className="block border-t border-slate-200 py-3 text-inherit"
              >
                <p className="text-sm font-medium">{p.title}</p>
                <p className="muted">{formatDate(p.dueDate)}</p>
              </Link>
            ))
          )}
          <Pagination page={postPage} setPage={setPostPage} length={posts.length} />
        </section>
        <section className="card">
          <h2 className="mb-4 font-semibold">Personal reminders</h2>
          {reminders.length === 0 ? (
            <p className="muted">No reminders yet.</p>
          ) : (
            reminders.map((r) => (
              <div key={r.id} className="flex items-center gap-2 border-t border-slate-200 py-3">
                <button
                  className="icon-btn"
                  aria-label={r.isCompleted ? 'Reopen reminder' : 'Complete reminder'}
                  onClick={async () => {
                    if (
                      await action(() =>
                        api.patch('/reminders/' + r.id + '/complete', { completed: !r.isCompleted })
                      )
                    )
                      load();
                  }}
                >
                  <Check size={19} className={r.isCompleted ? 'text-emerald-600' : ''} />
                </button>
                <div className="mr-auto min-w-0">
                  <p
                    className={'text-sm font-medium ' + (r.isCompleted ? 'line-through text-slate-400' : '')}
                  >
                    {r.title}
                  </p>
                  <p className="muted">
                    {formatDate(r.dueDate)} · {r.Organization?.name}
                  </p>
                </div>
                <button
                  className="icon-btn"
                  aria-label="Delete reminder"
                  onClick={async () => {
                    if (
                      confirm('Delete reminder?') &&
                      (await action(() => api.delete('/reminders/' + r.id), 'Reminder removed'))
                    )
                      load();
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))
          )}
          <Pagination page={page} setPage={setPage} length={reminders.length} />
        </section>
      </div>
      {modal && (
        <Modal title="New personal reminder" onClose={() => setModal(false)}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await action(
                  () => api.post('/reminders', { ...form, dueDate: iso(form.dueDate) }),
                  'Reminder created'
                )
              ) {
                setModal(false);
                load();
              }
            }}
          >
            <Field label="Workspace">
              <select
                className="field"
                value={form.organizationId}
                onChange={(e) => setForm({ ...form, organizationId: e.target.value })}
              >
                {organizations.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Title">
              <input
                className="field"
                required
                maxLength={150}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </Field>
            <Field label="Due at">
              <input
                className="field"
                type="datetime-local"
                required
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </Field>
            <button className="btn btn-primary w-full">Save reminder</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function Notifications() {
  const { tick, reload } = useOutletContext();
  const [notifications, setNotifications] = useState([]),
    [page, setPage] = useState(1),
    [error, setError] = useState(''),
    [unread, setUnread] = useState(0);
  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications', { params: { page } });
      setNotifications(data.data);
      setUnread(data.unread);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [page]);
  useEffect(() => {
    load();
  }, [load, tick]);
  async function mutate(callback) {
    if (await action(callback)) {
      load();
      reload();
    }
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="heading">Notifications</h1>
          <p className="muted mt-1">{unread} unread updates</p>
        </div>
        <button
          className="btn"
          disabled={!unread}
          onClick={() => mutate(() => api.patch('/notifications/read-all'))}
        >
          <Check size={17} /> Mark all read
        </button>
      </div>
      {error && <ErrorState message={error} retry={load} />}
      {notifications.length === 0 ? (
        <Empty title="You're all caught up">New notice and reminder notifications appear here.</Empty>
      ) : (
        <section className="card">
          {notifications.map((n) => (
            <div key={n.id} className="flex items-center gap-3 border-b border-slate-200 py-4 last:border-0">
              <span
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${n.isRead ? 'bg-slate-100 text-slate-500' : 'bg-indigo-100 text-indigo-700'}`}
              >
                <Bell size={18} />
              </span>
              <div className="mr-auto">
                <p className={`text-sm ${!n.isRead ? 'font-semibold' : ''}`}>{n.message}</p>
                <p className="muted">{formatDate(n.createdAt)}</p>
              </div>
              {!n.isRead && (
                <button
                  className="icon-btn"
                  aria-label="Mark notification read"
                  onClick={() => mutate(() => api.patch('/notifications/' + n.id + '/read'))}
                >
                  <Check size={18} />
                </button>
              )}
              <button
                className="icon-btn"
                aria-label="Delete notification"
                onClick={() => mutate(() => api.delete('/notifications/' + n.id))}
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))}
        </section>
      )}
      <Pagination page={page} setPage={setPage} length={notifications.length} />
    </div>
  );
}

export function Profile() {
  const user = useSelector((state) => state.auth.user),
    dispatch = useDispatch();
  const [name, setName] = useState(user.name),
    [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [busy, setBusy] = useState(false);
  return (
    <div className="max-w-xl space-y-5">
      <div>
        <h1 className="heading">Profile</h1>
        <p className="muted mt-1">Manage your account and password.</p>
      </div>
      <form
        className="card space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const r = await action(() => api.patch('/auth/profile', { name }), 'Profile saved');
          if (r) dispatch(setUser(r.data.data));
          setBusy(false);
        }}
      >
        <h2 className="font-semibold">Personal details</h2>
        <Field label="Name">
          <input
            className="field"
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Email">
          <input className="field" readOnly value={user.email} />
        </Field>
        <button className="btn btn-primary" disabled={busy}>
          Save profile
        </button>
      </form>
      <form
        className="card space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          if (await action(() => api.post('/auth/change-password', form), 'Password changed'))
            setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
          setBusy(false);
        }}
      >
        <h2 className="font-semibold">Change password</h2>
        {[
          ['currentPassword', 'Current password'],
          ['newPassword', 'New password'],
          ['confirmPassword', 'Confirm password'],
        ].map(([key, label]) => (
          <Field key={key} label={label}>
            <input
              className="field"
              type="password"
              autoComplete={key === 'currentPassword' ? 'current-password' : 'new-password'}
              required
              minLength={key === 'currentPassword' ? undefined : 8}
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          </Field>
        ))}
        <button className="btn btn-primary" disabled={busy}>
          Change password
        </button>
      </form>
    </div>
  );
}
export function JoinLink() {
  const { inviteCode } = useParams(),
    { reload } = useOutletContext(),
    navigate = useNavigate();
  return (
    <section className="card mx-auto max-w-md space-y-4 text-center">
      <KeyRound size={32} className="mx-auto text-indigo-600" />
      <h1 className="heading">Join workspace</h1>
      <p className="muted">You have been invited with code {inviteCode}.</p>
      <button
        className="btn btn-primary w-full"
        onClick={async () => {
          const r = await action(() => api.post('/organizations/join', { inviteCode }), 'Workspace joined');
          if (r) {
            reload();
            navigate('/organization/' + r.data.data.id);
          }
        }}
      >
        Accept invite
      </button>
    </section>
  );
}
