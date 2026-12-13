import { Navigate } from 'react-router';
import SessionPending from '../../components/SessionPending/SessionPending';
import { useAppSelector } from '../../shared/store/hooks';
import LandingContent from './widgets/LandingContent/LandingContent';

export default function Home() {
  const authed = useAppSelector((state) => state.auth.authed);
  if (authed === null) return <SessionPending />;
  if (authed) return <Navigate to="/diary" replace />;
  return <LandingContent />;
}
