export interface NotificationBadgeProps {
  count?: number | string;
  dot?: boolean;
}

export function NotificationBadge({ count, dot }: NotificationBadgeProps) {
  if (dot) return <span className="nbadge nbadge--dot" aria-hidden="true" />;
  if (count === undefined || count === 0) return null;
  return <span className="nbadge">{count}</span>;
}
