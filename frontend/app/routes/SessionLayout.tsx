import { useEffect } from 'react';
import { Outlet } from 'react-router';
import { useCheckSessionQuery } from '../shared/api/auth/authApi';
import { setSession } from '../shared/store/auth/authSlice';
import { useAppDispatch, useAppSelector } from '../shared/store/hooks';

export default function SessionLayout() {
  const authed = useAppSelector((state) => state.auth.authed);
  const dispatch = useAppDispatch();
  const { data: session, isError } = useCheckSessionQuery(undefined, { skip: authed !== null });

  useEffect(() => {
    if (authed !== null) return;
    if (session) dispatch(setSession(session));
    else if (isError) dispatch(setSession(null));
  }, [authed, dispatch, isError, session]);

  if (authed === null) {
    return <div className="spinner" style={{ paddingTop: 120 }}>Загрузка...</div>;
  }
  return <Outlet />;
}
