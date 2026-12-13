import { useNavigate } from 'react-router';
import { Button } from '../../components/ui';
import { useLogoutMutation } from '../../shared/api/auth/authApi';
import { baseApi } from '../../shared/api/baseApi';
import { useGetSettingsQuery } from '../../shared/api/profile/profileApi';
import { resetTheme } from '../../shared/helpers/theme';
import { setSession } from '../../shared/store/auth/authSlice';
import { useAppDispatch } from '../../shared/store/hooks';
import AccountSettings from './widgets/AccountSettings/AccountSettings';
import DiaryExport from './widgets/DiaryExport/DiaryExport';
import DeleteData from './widgets/DeleteData/DeleteData';
import { Documents, ResearchPreview } from './widgets/ProfileSections/ProfileSections';
import Reminders from './widgets/Reminders/Reminders';
import ResponseSettings from './widgets/ResponseSettings/ResponseSettings';
import styles from './widgets/Profile.module.css';

export default function Profile() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { currentData, isError, refetch } = useGetSettingsQuery();
  const [logout, { isLoading }] = useLogoutMutation();

  async function finishSession() {
    resetTheme();
    await navigate('/login', { replace: true });
    dispatch(setSession(null));
    dispatch(baseApi.util.resetApiState());
  }

  async function handleLogout() {
    await logout().catch(() => {});
    await finishSession();
  }

  const logoutButton = <Button variant="secondary" disabled={isLoading} onClick={handleLogout}>Выйти</Button>;

  return (
    <section className={styles.profile}>
      <header className={styles.heading}>
        <h1>Профиль</h1>
        <p>Почта, настройки и твои записи</p>
      </header>
      {isError ? (
        <p role="alert">Не удалось загрузить профиль. <Button type="button" onClick={refetch}>Повторить</Button></p>
      ) : !currentData ? (
        <p role="status">Загрузка профиля…</p>
      ) : (
        <div className={styles.grid}>
          <div className={styles.column}>
            <ResponseSettings mode={currentData.response_mode} />
            <DiaryExport />
            <div className={styles.reminders}><Reminders /></div>
          </div>
          <div className={styles.column}>
            <ResearchPreview />
            <AccountSettings email={currentData.maskedEmail} gender={currentData.gender} />
            <div className={styles.documents}><Documents /></div>
            <div className={styles.deletion}><DeleteData onAccountDeleted={finishSession} /></div>
            <div className={styles.logout}>{logoutButton}</div>
          </div>
        </div>
      )}
      {(!currentData || isError) && <div>{logoutButton}</div>}
    </section>
  );
}
