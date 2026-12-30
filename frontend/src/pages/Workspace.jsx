import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Plus,
  Search,
  Users,
  Copy,
  Settings,
  ClipboardList,
  Pin,
  Shield,
  LogOut,
  Trash2,
} from 'lucide-react';
import api, { errorMessage } from '../api/axios';
import { action, Empty, ErrorState, Field, Loading, Pagination, formatDate } from '../components/Common';
import { NoticeCard, NoticeForm, categories, categoryLabel } from '../components/Notices';

export default function Workspace() {
  const { id } = useParams();
  return <WorkspaceBoard key={id} id={id} />;
}

function WorkspaceBoard({ id }) {
  const user = useSelector((state) => state.auth.user);
  const { tick, reload } = useOutletContext();
  const navigate = useNavigate();
  const [org, setOrg] = useState(null);
  const [error, setError] = useState('');
  const [orgError, setOrgError] = useState('');
  const [tab, setTab] = useState('notices');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [manage, setManage] = useState(false);
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [loadedQuery, setLoadedQuery] = useState(null);
  const [form, setForm] = useState(null);
  const manager = ['owner', 'admin'].includes(org?.role);
  const publisher = manager || org?.role === 'publisher';
  const loadOrg = useCallback(async () => {
    try {
      const { data } = await api.get('/organizations/' + id);
      setOrg(data.data);
      setOrgError('');
    } catch (err) {
      setOrgError(errorMessage(err));
      if ([403, 404].includes(err.response?.status)) setOrg(null);
    }
  }, [id]);
  useEffect(() => {
    loadOrg();
  }, [loadOrg, tick]);
  const [revision, setRevision] = useState(0);
  const load = () => {
    setRevision((n) => n + 1);
    loadOrg();
    reload();
  };
  const query = JSON.stringify([id, search, category, page, manage]);
  const loading = loadedQuery !== query;
  useEffect(() => {
    let active = true;
    setError('');
    const timer = setTimeout(
      async () => {
        try {
          const { data } = await api.get('/posts/organization/' + id, {
            params: { search, type: category, page, manage },
          });
          if (active) setPosts(data.data);
        } catch (err) {
          if (active) {
            setError(errorMessage(err));
            if (loadedQuery !== query || [403, 404].includes(err.response?.status)) setPosts([]);
          }
        } finally {
          if (active) setLoadedQuery(query);
        }
      },
      search ? 250 : 0
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, search, category, page, manage, revision, tick, query]);
  if (!org) return orgError ? <ErrorState message={orgError} retry={loadOrg} /> : <Loading />;
  return (
    <div className="space-y-5">
      {orgError && <ErrorState message={orgError} retry={loadOrg} />}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 place-items-center rounded-xl bg-indigo-100 text-xl font-bold text-indigo-700">
            {org.name.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <h1 className="heading">{org.name}</h1>
            <p className="muted mt-1">
              {org.description || 'Private workspace'} · <span className="capitalize">{org.role}</span>
            </p>
          </div>
        </div>
        {publisher && (
          <button className="btn btn-primary" onClick={() => setForm({})}>
            <Plus size={18} /> New notice
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {[
          [Pin, 'Notices', 'notices'],
          [Users, 'Members', 'members'],
          [Settings, 'Settings', 'settings'],
          ...(manager ? [[ClipboardList, 'Activity', 'audit']] : []),
        ].map(([Icon, name, value]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium ${tab === value ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-indigo-600'}`}
          >
            <Icon size={16} />
            {name}
          </button>
        ))}
      </div>
      {tab === 'notices' && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[180px] flex-1">
              <Search size={17} className="absolute left-3 top-3 text-slate-400" />
              <input
                className="field pl-9"
                aria-label="Search notices"
                placeholder="Search title, content or tags"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <select
              aria-label="Category"
              className="field w-auto"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {categoryLabel(c)}
                </option>
              ))}
            </select>
            {publisher && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={manage}
                  onChange={(e) => {
                    setManage(e.target.checked);
                    setPage(1);
                  }}
                />{' '}
                Include scheduled / expired
              </label>
            )}
          </div>
          {error && <ErrorState message={error} retry={load} />}
          {loading ? (
            <Loading />
          ) : posts.length === 0 ? (
            <Empty title="No notices found">
              {publisher ? 'Publish a notice or change your filters.' : 'New notices will appear here.'}
            </Empty>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {posts.map((post) => (
                <NoticeCard
                  key={post.id}
                  post={post}
                  manager={manager}
                  canEdit={manager || (publisher && post.createdBy === user.id)}
                  onEdit={setForm}
                  reload={load}
                />
              ))}
            </div>
          )}
          <Pagination page={page} setPage={setPage} length={posts.length} />
        </>
      )}
      {tab === 'members' && <Members org={org} tick={tick} reload={load} />}
      {tab === 'settings' && (
        <WorkspaceSettings
          key={org.id}
          org={org}
          reload={load}
          onExit={() => {
            reload();
            navigate('/');
          }}
        />
      )}
      {tab === 'audit' && manager && <Audit org={org} tick={tick} />}
      {form && (
        <NoticeForm
          post={form.id ? form : null}
          organizationId={id}
          manager={manager}
          onClose={() => setForm(null)}
          reload={load}
        />
      )}
    </div>
  );
}
function Members({ org, tick, reload }) {
  const user = useSelector((state) => state.auth.user);
  const [members, setMembers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [page, setPage] = useState(1);
  const [requestPage, setRequestPage] = useState(1);
  const [error, setError] = useState('');
  const manager = ['owner', 'admin'].includes(org.role);
  const fetchMembers = useCallback(async () => {
    try {
      const { data } = await api.get('/organizations/' + org.id + '/members', { params: { page } });
      setMembers(data.data);
      if (manager) {
        const r = await api.get('/organizations/' + org.id + '/requests', { params: { page: requestPage } });
        setRequests(r.data.data);
      }
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [org.id, page, requestPage, manager]);
  useEffect(() => {
    fetchMembers();
  }, [fetchMembers, tick]);
  async function mutate(callback, message) {
    if (await action(callback, message)) {
      fetchMembers();
      reload();
    }
  }
  return (
    <div className="space-y-4">
      {error && <ErrorState message={error} retry={fetchMembers} />}
      <div className="card flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">Members ({org.memberCount})</h2>
          <p className="muted">Members can view notices. Publishers can post.</p>
        </div>
        {org.role === 'member' && (
          <button
            className="btn btn-primary"
            onClick={() =>
              mutate(
                () => api.post('/organizations/' + org.id + '/request-publisher'),
                'Publisher request sent'
              )
            }
          >
            <Shield size={16} /> Request publisher access
          </button>
        )}
      </div>
      {manager && (
        <section className="card">
          <h3 className="mb-4 font-semibold">Publisher requests</h3>
          {requests.length === 0 ? (
            <p className="muted">No pending requests.</p>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="flex items-center gap-2 border-t border-slate-200 py-3">
                <span className="mr-auto text-sm">{r.User?.name}</span>
                <button
                  className="btn btn-primary"
                  onClick={() =>
                    mutate(
                      () => api.patch('/organizations/' + org.id + '/requests/' + r.id, { approve: true }),
                      'Request approved'
                    )
                  }
                >
                  Approve
                </button>
                <button
                  className="btn"
                  onClick={() =>
                    mutate(
                      () => api.patch('/organizations/' + org.id + '/requests/' + r.id, { approve: false }),
                      'Request declined'
                    )
                  }
                >
                  Decline
                </button>
              </div>
            ))
          )}
          <Pagination page={requestPage} setPage={setRequestPage} length={requests.length} />
        </section>
      )}
      <section className="card space-y-2">
        {members.map((m) => {
          const editable =
            manager &&
            m.role !== 'owner' &&
            m.userId !== user.id &&
            (org.role === 'owner' || m.role !== 'admin');
          return (
            <div
              key={m.id}
              className="flex flex-wrap items-center gap-3 border-b border-slate-200 py-3 last:border-0"
            >
              <span className="grid h-9 w-9 place-items-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                {m.User?.name?.slice(0, 2).toUpperCase()}
              </span>
              <span className="mr-auto text-sm font-medium">
                {m.User?.name}
                {m.userId === user.id ? ' (you)' : ''}
              </span>
              {editable ? (
                <>
                  <select
                    aria-label={'Role for ' + m.User?.name}
                    className="field w-auto"
                    value={m.role}
                    onChange={(e) =>
                      mutate(
                        () =>
                          api.patch('/organizations/' + org.id + '/members/' + m.userId, {
                            role: e.target.value,
                          }),
                        'Role changed'
                      )
                    }
                  >
                    <option value="member">Member</option>
                    <option value="publisher">Publisher</option>
                    {org.role === 'owner' && <option value="admin">Admin</option>}
                  </select>
                  <button
                    aria-label={'Remove ' + m.User?.name}
                    className="icon-btn"
                    onClick={() => {
                      if (confirm('Remove this member?'))
                        mutate(
                          () => api.delete('/organizations/' + org.id + '/members/' + m.userId),
                          'Member removed'
                        );
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                  {org.role === 'owner' && (
                    <button
                      className="btn"
                      onClick={() => {
                        if (confirm('Transfer ownership to ' + m.User?.name + '? You will become an admin.'))
                          mutate(
                            () => api.post('/organizations/' + org.id + '/transfer', { userId: m.userId }),
                            'Ownership transferred'
                          );
                      }}
                    >
                      Transfer ownership
                    </button>
                  )}
                </>
              ) : (
                <span className="badge capitalize">{m.role}</span>
              )}
            </div>
          );
        })}
        <Pagination page={page} setPage={setPage} length={members.length} />
      </section>
    </div>
  );
}
function WorkspaceSettings({ org, reload, onExit }) {
  const [name, setName] = useState(org.name),
    [description, setDescription] = useState(org.description || '');
  const manager = ['owner', 'admin'].includes(org.role);
  return (
    <div className="space-y-4">
      {manager && (
        <>
          <form
            className="card space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await action(
                  () => api.patch('/organizations/' + org.id, { name, description }),
                  'Settings saved'
                )
              )
                reload();
            }}
          >
            <h2 className="font-semibold">Workspace details</h2>
            <Field label="Name">
              <input
                className="field"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label="Description">
              <textarea
                className="field"
                rows="3"
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            <button className="btn btn-primary">Save settings</button>
          </form>
          <section className="card space-y-3">
            <h2 className="font-semibold">Invitation</h2>
            <p className="muted">
              Share the code or link with the people you want to invite.{' '}
              {org.inviteExpiresAt
                ? 'Expires ' + formatDate(org.inviteExpiresAt)
                : 'Older code has no expiration.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                aria-label="Invite code"
                className="field flex-1 font-mono"
                readOnly
                value={org.inviteCode || ''}
              />
              <button
                className="btn"
                onClick={() =>
                  action(() => navigator.clipboard.writeText(org.inviteCode), 'Invite code copied')
                }
              >
                <Copy size={15} /> Copy code
              </button>
              <button
                className="btn"
                onClick={() =>
                  action(
                    () => navigator.clipboard.writeText(location.origin + '/join/' + org.inviteCode),
                    'Invitation link copied'
                  )
                }
              >
                Copy link
              </button>
            </div>
            <button
              className="btn"
              onClick={async () => {
                if (
                  confirm('Invalidate the previous invite code?') &&
                  (await action(() => api.post('/organizations/' + org.id + '/invite'), 'New code generated'))
                )
                  reload();
              }}
            >
              Regenerate code
            </button>
          </section>
        </>
      )}
      <section className="card space-y-3">
        <h2 className="font-semibold">Danger zone</h2>
        <p className="muted">
          {org.role === 'owner'
            ? 'Deleting this workspace permanently removes its notices and members. You can also transfer ownership from the Members tab.'
            : 'Leave this workspace and lose access to its notices.'}
        </p>
        <button
          className="btn btn-danger"
          onClick={async () => {
            if (
              confirm(org.role === 'owner' ? 'Permanently delete this workspace?' : 'Leave workspace?') &&
              (await action(
                () =>
                  org.role === 'owner'
                    ? api.delete('/organizations/' + org.id)
                    : api.post('/organizations/' + org.id + '/leave'),
                org.role === 'owner' ? 'Workspace deleted' : 'Workspace left'
              ))
            )
              onExit();
          }}
        >
          {org.role === 'owner' ? <Trash2 size={16} /> : <LogOut size={16} />}{' '}
          {org.role === 'owner' ? 'Delete workspace' : 'Leave workspace'}
        </button>
      </section>
    </div>
  );
}
function Audit({ org, tick }) {
  const [logs, setLogs] = useState([]),
    [page, setPage] = useState(1),
    [error, setError] = useState('');
  useEffect(() => {
    api
      .get('/organizations/' + org.id + '/audit', { params: { page } })
      .then((r) => setLogs(r.data.data))
      .catch((e) => setError(errorMessage(e)));
  }, [org.id, page, tick]);
  return (
    <div className="card">
      {error && <ErrorState message={error} />}
      <h2 className="mb-4 font-semibold">Activity log</h2>
      {logs.length === 0 ? (
        <p className="muted">No administrative activity yet.</p>
      ) : (
        logs.map((log) => (
          <div key={log.id} className="border-t border-slate-200 py-3">
            <p className="text-sm font-medium">{log.action}</p>
            <p className="muted">
              {log.actor?.name} · {formatDate(log.createdAt)}
            </p>
          </div>
        ))
      )}
      <Pagination page={page} setPage={setPage} length={logs.length} />
    </div>
  );
}
