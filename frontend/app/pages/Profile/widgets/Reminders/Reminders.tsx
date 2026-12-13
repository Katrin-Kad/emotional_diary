import { IconCalendarPlus } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { Button, Card, Segmented, Toggle } from '../../../../components/ui';
import styles from '../Profile.module.css';
import { downloadReminderCalendar } from './calendar';
import { openPushSettings, removePushSettings, savePushSettings, supportsPush } from './push';
import layout from './Reminders.module.css';

const methods = [
  { value: 'push', label: 'Уведомление' },
  { value: 'calendar', label: 'Календарь' },
];
const defaultTime = '21:00';
const timeIsValid = (time: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

export default function Reminders() {
  const available = supportsPush();
  const [method, setMethod] = useState('push');
  const [time, setTime] = useState(defaultTime);
  const [savedTime, setSavedTime] = useState<string | null>(null);
  const [settings, setSettings] = useState<Awaited<ReturnType<typeof openPushSettings>>>(null);
  const [loading, setLoading] = useState(available);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!available) return;
    let active = true;
    void openPushSettings().then((result) => {
      if (!active) return;
      setSettings(result);
      const restoredTime = result?.time;
      if (restoredTime) {
        setSavedTime(restoredTime);
        setTime((current) => current === defaultTime ? restoredTime : current);
      }
    }).catch(() => {
      if (active) setMessage('Не удалось загрузить уведомления. Попробуй обновить страницу.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [available]);

  async function changeNotification(enabled: boolean, askPermission = false) {
    if (!settings) return;
    setSaving(true);
    setMessage('');
    try {
      if (enabled) {
        const permission = askPermission && Notification.permission === 'default'
          ? await Notification.requestPermission()
          : Notification.permission;
        if (permission !== 'granted') {
          setMessage('Разрешение на уведомления не получено. Можно добавить напоминание в календарь.');
          return;
        }
        await savePushSettings(settings, time);
        setSavedTime(time);
      } else {
        await removePushSettings(settings.registration);
        setSavedTime(null);
      }
    } catch {
      setMessage('Не удалось сохранить уведомления. Попробуй ещё раз.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className={`${styles.panel} ${layout.panel}`}>
      <h2>Напоминания</h2>
      {method === 'push' && (
        <div className={layout.toggle}>
          <Toggle label="Напоминать вечером" checked={!!savedTime} onChange={(enabled) => changeNotification(enabled, enabled)}
            disabled={!settings || loading || saving || (!savedTime && !timeIsValid(time))} />
          <p className={styles.muted}>Каждый день в {savedTime ?? (time || defaultTime)}</p>
        </div>
      )}
      <Segmented label="Способ напоминания" options={methods} value={method} onChange={setMethod} className={layout.method} />
      <label className={layout.time}>
        Время напоминания
        <input type="text" inputMode="numeric" placeholder="ЧЧ:ММ" value={time} onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, '').slice(0, 4);
          setTime(digits.length > 2 ? digits.slice(0, 2) + ':' + digits.slice(2) : digits);
        }} />
      </label>
      {method === 'push' ? (
        <>
          {savedTime && savedTime !== time && (
            <Button className={layout.action} variant="secondary" disabled={saving || !timeIsValid(time)}
              onClick={() => changeNotification(true)}>Сохранить время</Button>
          )}
          <p className={`${styles.muted} ${layout.hint}`}>
            На iPhone добавь «Аффекту» на экран «Домой» и открой её оттуда. Нужна iOS 16.4 или новее.
          </p>
          {!settings && !loading && !message && (
            <p className={styles.muted}>Можно добавить напоминание в календарь.</p>
          )}
          {message && <p className={styles.error} role="status">{message}</p>}
        </>
      ) : (
        <Button className={layout.action} variant="secondary" disabled={!timeIsValid(time)}
          onClick={() => downloadReminderCalendar(time)}>
          <IconCalendarPlus size={18} aria-hidden="true" />
          Добавить в календарь
        </Button>
      )}
    </Card>
  );
}
