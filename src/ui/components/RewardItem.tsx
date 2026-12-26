import { GameIcon } from './GameIcon';
import { formatAmount } from '../utils/format';

export interface RewardItemProps {
  icon: string;
  amount: number;
  suffix?: string;
}

export function RewardItem({ icon, amount, suffix = '' }: RewardItemProps) {
  if (amount <= 0) return null;
  return (
    <span className="quest-reward-pill num">
      <GameIcon name={icon} size={13} />
      +{formatAmount(amount)}
      {suffix}
    </span>
  );
}
