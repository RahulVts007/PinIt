import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Pin, ArrowRight, ShieldCheck, CalendarDays, Bell } from 'lucide-react';
import api, { errorMessage } from '../api/axios';
import { setUser } from '../redux/store';
import { Field } from '../components/Common';

export default function Auth({ register = false }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dispatch = useDispatch();
  const location = useLocation();
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/auth/' + (register ? 'register' : 'login'), form);
      dispatch(setUser(data.data));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-[#24263f] p-12 text-white lg:flex xl:p-16">
        <div className="flex items-center gap-2 text-2xl font-bold">
          <span className="rounded-xl bg-indigo-500 p-2">
            <Pin size={22} />
          </span>{' '}
          PinIt
        </div>
        <div className="max-w-xl">
          <h1 className="text-5xl font-bold leading-tight">
            Important things,
            <br /> in one place.
          </h1>
          <p className="mt-5 max-w-md text-lg text-indigo-100">
            A private notice board for your college, club or team.
          </p>
          <div className="mt-10 space-y-5">
            {[
              [ShieldCheck, 'Private workspaces'],
              [CalendarDays, 'Never miss a deadline'],
              [Bell, 'Updates as they happen'],
            ].map(([Icon, label]) => (
              <div key={label} className="flex items-center gap-3 text-indigo-100">
                <Icon size={20} />
                {label}
              </div>
            ))}
          </div>
        </div>
        <span className="text-sm text-indigo-200">PinIt • Your campus, connected</span>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div className="flex items-center gap-2 text-xl font-bold lg:hidden">
            <Pin className="text-indigo-600" /> PinIt
          </div>
          <div>
            <h2 className="heading">{register ? 'Create your account' : 'Welcome back'}</h2>
            <p className="muted mt-2">
              {register ? 'Join your organization and stay in the loop.' : 'Sign in to your notice board.'}
            </p>
          </div>
          {error && (
            <div role="alert" className="form-error">
              {error}
            </div>
          )}
          {register && (
            <Field label="Name">
              <input
                className="field"
                name="name"
                autoComplete="name"
                required
                maxLength={80}
                value={form.name}
                onChange={change}
              />
            </Field>
          )}
          <Field label="Email">
            <input
              className="field"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              value={form.email}
              onChange={change}
            />
          </Field>
          <Field label="Password">
            <input
              className="field"
              name="password"
              type="password"
              autoComplete={register ? 'new-password' : 'current-password'}
              required
              minLength={register ? 8 : undefined}
              value={form.password}
              onChange={change}
            />
          </Field>
          <button className="btn btn-primary w-full py-3" disabled={busy}>
            {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
            <ArrowRight size={16} />
          </button>
          <p className="muted text-center">
            {register ? 'Already have an account?' : 'New to PinIt?'}{' '}
            <Link state={location.state} className="font-semibold" to={register ? '/login' : '/register'}>
              {register ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </form>
      </section>
    </main>
  );
}
