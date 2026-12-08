import { NavLink } from 'react-router';
import { ym } from '../../../shared/helpers/ym';
import type { Tab } from '../navigation';

export default function TabLink({ tab: { to, label, Icon, goal }, onClick }: { tab: Tab & { goal?: string }; onClick?: () => void }) {
  return (
    <NavLink to={to} end={to === '/'} onClick={() => {
      if (goal) ym('reachGoal', goal);
      onClick?.();
    }}>
      <Icon size={18} aria-hidden="true" />
      {label}
    </NavLink>
  );
}
