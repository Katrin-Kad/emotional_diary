import { useNavigate } from 'react-router';
import { Button } from '../../components/ui';
import PageFrame from '../../components/PageFrame/PageFrame';
import { useLogoutMutation } from '../../shared/api/auth/authApi';
import { baseApi } from '../../shared/api/baseApi';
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
    dispatch(baseApi.util.resetApiState());
  };

  return (
    <PageFrame title="Профиль">
      <Button variant="secondary" disabled={isLoading} onClick={handleLogout}>Выйти</Button>
    </PageFrame>
  );
}
