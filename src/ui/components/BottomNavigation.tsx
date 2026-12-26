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
  { key: 'sect', icon: 'nav/sect', label: '문파' },
  { key: 'train', icon: 'nav/train', label: '제자' },
  { key: 'books', icon: 'nav/books', label: '비급', center: true },
  { key: 'stages', icon: 'nav/stages', label: '강호' },
  { key: 'ledger', icon: 'nav/ledger', label: '장부' }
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
              <GameIcon name={tab.icon} size={tab.center ? 34 : 26} />
              {badgeCount !== undefined && <NotificationBadge count={badgeCount} />}
              {showDot && <NotificationBadge dot />}
            </span>
            <span className="nav-lbl">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
