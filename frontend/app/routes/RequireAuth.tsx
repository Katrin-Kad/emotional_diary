import { Navigate, Outlet, useLocation } from 'react-router';
import { nextPageSearch } from '../shared/helpers/authRedirect';
import { useAppSelector } from '../shared/store/hooks';
import SessionPending from '../components/SessionPending/SessionPending';

export default function RequireAuth() {
  const authed = useAppSelector((state) => state.auth.authed);
  const { pathname, search, hash } = useLocation();

  if (authed === null) return <SessionPending />;
  if (!authed) {
    return <Navigate to={{ pathname: '/login', search: nextPageSearch(pathname + search + hash) }} replace />;
  }

  return <Outlet />;
}
