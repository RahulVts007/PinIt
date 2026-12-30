import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, Users, Plus, KeyRound, Bell } from 'lucide-react';
import api from '../api/axios';
import { Empty, formatDate } from '../components/Common';
export default function Dashboard() {
  const { organizations, open, tick } = useOutletContext();
  const [notices, setNotices] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  useEffect(() => {
    let active = true;
    Promise.all([api.get('/posts/search'), api.get('/posts/search?upcoming=true')])
      .then(([a, b]) => {
        if (active) {
          setNotices(a.data.data.slice(0, 5));
          setUpcoming(b.data.data.slice(0, 4));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tick]);
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="heading">Overview</h1>
          <p className="muted mt-1">Your workspaces and latest announcements.</p>
        </div>
        <button className="btn" onClick={() => open('join')}>
          <KeyRound size={17} /> Join workspace
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          [Users, 'Workspaces', organizations.length],
          [Bell, 'Latest notices shown', notices.length],
          [CalendarDays, 'Upcoming shown', upcoming.length],
        ].map(([Icon, label, count]) => (
          <div className="card flex items-center gap-4" key={label}>
            <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
              <Icon size={22} />
            </div>
            <div>
              <p className="muted">{label}</p>
              <p className="text-2xl font-bold">{count}</p>
            </div>
          </div>
        ))}
      </div>
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Your workspaces</h2>
          <button className="btn" onClick={() => open('create')}>
            <Plus size={16} /> New
          </button>
        </div>
        {organizations.length === 0 ? (
          <Empty title="No workspaces yet">Create one for your team or join with an invite code.</Empty>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {organizations.map((org) => (
              <Link
                key={org.id}
                to={'/organization/' + org.id}
                className="card group text-inherit hover:border-indigo-300"
              >
                <div className="flex items-start justify-between">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-100 font-bold text-indigo-700">
                    {org.name.slice(0, 2).toUpperCase()}
                  </span>
                  <ArrowUpRight size={19} className="text-slate-400 group-hover:text-indigo-600" />
                </div>
                <h3 className="mt-4 font-semibold">{org.name}</h3>
                <p className="muted mt-1 line-clamp-2 min-h-10">
                  {org.description || 'Private notice board'}
                </p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="badge capitalize">{org.role}</span>
                  <span className="muted flex items-center gap-1">
                    <Users size={15} />
                    {org.memberCount}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 font-semibold">Recent notices</h2>
          {notices.length === 0 ? (
            <p className="muted">No notices to show.</p>
          ) : (
            notices.map((p) => (
              <Link
                key={p.id}
                to={'/organization/' + p.organizationId}
                className="flex items-center justify-between gap-3 border-t border-slate-200 py-3 text-inherit"
              >
                <div>
                  <p className="text-sm font-medium">{p.title}</p>
                  <p className="muted capitalize">
                    {p.type} · {p.creator?.name}
                  </p>
                </div>
                <ArrowUpRight size={16} className="shrink-0 text-slate-400" />
              </Link>
            ))
          )}
        </section>
        <section className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Upcoming deadlines</h2>
            <Link className="text-sm" to="/calendar">
              View all
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="muted">No upcoming deadlines.</p>
          ) : (
            upcoming.map((p) => (
              <Link
                key={p.id}
                className="block border-t border-slate-200 py-3 text-inherit"
                to={'/organization/' + p.organizationId}
              >
                <p className="text-sm font-medium">{p.title}</p>
                <p className="muted">{formatDate(p.dueDate)}</p>
              </Link>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
