import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router';
import { useAppDispatch, useAppSelector } from '../shared/store/hooks';
import { setSession } from '../shared/store/auth/authSlice';
import { useLazyCheckSessionQuery } from '../shared/api/auth/authApi';

export default function ProtectedRoute() {
  const authed = useAppSelector((state) => state.auth.authed);
  const dispatch = useAppDispatch();
  const [checkSession] = useLazyCheckSessionQuery();

  useEffect(() => {
    if (authed !== null) return;
    checkSession()
      .unwrap()
      .then((session) => dispatch(setSession(session)))
      .catch(() => dispatch(setSession(null)));
  }, [authed, checkSession, dispatch]);

  if (authed === null) {
    return <div className="spinner" style={{ paddingTop: 120 }}>Загрузка...</div>;
  }
  if (!authed) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}
