import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { io } from 'socket.io-client';
import api from './api/axios';
import { setUser } from './redux/store';
import { Loading, ErrorState } from './components/Common';
import Auth from './pages/Auth';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Workspace from './pages/Workspace';
import { Saved, Calendar, Notifications, Profile, JoinLink } from './pages/Personal';

export default function App() {
  const user = useSelector((state) => state.auth.user);
  const dispatch = useDispatch();
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState('');
  const [organizations, setOrganizations] = useState([]);
  const [unread, setUnread] = useState(0);
  const [tick, setTick] = useState(0);
  const initialize = useCallback(async () => {
    setLoading(true);
    setInitError('');
    try {
      const { data } = await api.get('/auth/profile');
      dispatch(setUser(data.data));
    } catch (error) {
      if (error.response?.status !== 401) setInitError('Could not reach the server.');
    } finally {
      setLoading(false);
    }
  }, [dispatch]);
  useEffect(() => {
    initialize();
  }, [initialize]);
  const reload = useCallback(async () => {
    if (!user) return;
    try {
      const [org, notifications] = await Promise.all([api.get('/organizations'), api.get('/notifications')]);
      setOrganizations(org.data.data);
      setUnread(notifications.data.unread);
    } catch (error) {
      if (error.response?.status === 401) dispatch(setUser(null));
    }
  }, [user, dispatch]);
  useEffect(() => {
    if (!user) {
      setOrganizations([]);
      setUnread(0);
      return;
    }
    const refresh = () => {
      reload();
      setTick((value) => value + 1);
    };
    const socket = io({ withCredentials: true });
    socket.on('refresh', refresh);
    socket.on('connect', refresh);
    const interval = setInterval(refresh, 30000);
    const interceptor = api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login'))
          dispatch(setUser(null));
        return Promise.reject(error);
      }
    );
    refresh();
    return () => {
      socket.disconnect();
      clearInterval(interval);
      api.interceptors.response.eject(interceptor);
    };
  }, [user, reload, dispatch]);
  if (loading) return <Loading />;
  if (initError)
    return (
      <div className="mx-auto max-w-md p-8">
        <ErrorState message={initError} retry={initialize} />
      </div>
    );
  if (!user)
    return (
      <Routes>
        <Route path="/login" element={<Auth />} />
        <Route path="/register" element={<Auth register />} />
        <Route path="*" element={<Navigate to="/login" state={{ from: location.pathname }} replace />} />
      </Routes>
    );
  const from = location.state?.from;
  const destination =
    typeof from === 'string' && /^\/(?![\/\\])/.test(from) && !['/login', '/register'].includes(from)
      ? from
      : '/';
  return (
    <Routes>
      <Route path="/login" element={<Navigate to={destination} replace />} />
      <Route path="/register" element={<Navigate to={destination} replace />} />
      <Route element={<Layout organizations={organizations} reload={reload} tick={tick} unread={unread} />}>
        <Route index element={<Dashboard />} />
        <Route path="/dashboard" element={<Navigate to="/" replace />} />
        <Route path="/organization/:id" element={<Workspace />} />
        <Route path="/saved" element={<Saved />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/join/:inviteCode" element={<JoinLink />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
