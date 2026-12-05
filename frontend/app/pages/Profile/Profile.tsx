import { useNavigate } from 'react-router';
import PageFrame from '../../routes/PageFrame';
import { useLogoutMutation } from '../../shared/api/auth/authApi';
import { resetTheme } from '../../shared/helpers/theme';
import { setSession } from '../../shared/store/auth/authSlice';
import { useAppDispatch } from '../../shared/store/hooks';

export default function Profile() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [logout, { isLoading }] = useLogoutMutation();

  const handleLogout = async () => {
    await logout().catch(() => {});
    resetTheme();
    await navigate('/login', { replace: true });
    dispatch(setSession(null));
  };

  return (
    <PageFrame title="Профиль">
      <button className="btn btn-ghost" type="button" disabled={isLoading} onClick={handleLogout}>Выйти</button>
    </PageFrame>
  );
}
