import type { TabKey } from '../App';
import { GameIcon } from './GameIcon';
import { NotificationBadge } from './NotificationBadge';

export interface BottomNavigationProps {
  activeTab: TabKey;
  onSelect: (tab: Exclude<TabKey, null>) => void;
  ticketCount: number;
  canBreakthrough: boolean;
}

const TABS: readonly { key: Exclude<TabKey, null>; icon: string; label: string; center?: boolean }[] = [
  { key: 'sect', icon: 'sect', label: '문파' },
  { key: 'train', icon: 'robe', label: '제자' },
  { key: 'books', icon: 'book', label: '비급', center: true },
  { key: 'stages', icon: 'swords', label: '강호' },
  { key: 'ledger', icon: 'bag', label: '장부' }
];

export function BottomNavigation({ activeTab, onSelect, ticketCount, canBreakthrough }: BottomNavigationProps) {
  return (
    <nav className="nav-grid" aria-label="주 메뉴">
      {TABS.map((tab) => {
        const active = activeTab === tab.key;
        const badgeCount = tab.key === 'books' && ticketCount > 0 ? ticketCount : undefined;
        const showDot = tab.key === 'train' && canBreakthrough;
        return (
          <button
            key={tab.key}
            type="button"
            className={`nav-tab ${tab.center ? 'nav-tab--center' : ''} ${active ? 'active' : ''}`.trim()}
            aria-current={active ? 'page' : undefined}
            onClick={() => onSelect(tab.key)}
          >
            <span className="nav-ico-wrap">
              <GameIcon name={tab.icon} size={tab.center ? 32 : 24} />
            </span>
            <span>{tab.label}</span>
            {badgeCount !== undefined && <NotificationBadge count={badgeCount} />}
            {showDot && <NotificationBadge dot />}
          </button>
        );
      })}
    </nav>
  );
}
