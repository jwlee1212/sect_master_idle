import { App as CapApp } from '@capacitor/app';
import { soundManager } from '../audio/soundManager';
import { useGameStore } from '../store/gameStore';

export function watchLifecycle(notify: (msg: string) => void) {
  let nativeActive = true,
    pageVisible = true,
    disposed = false;
  function sync() {
    if (disposed) return;
    const s = useGameStore.getState();
    const active = nativeActive && pageVisible && !document.hidden;
    if (s.status === 'protected' || active === !s.paused) return;
    if (!active) {
      s.pause();
      soundManager.suspend();
      return;
    }
    const restored = s.status === 'recovered';
    const r = s.claimPatrol();
    soundManager.resume();
    const payout = r.silver || r.xp ? '복귀 정산 · 은자 +' + r.silver + '냥 · 수련치 +' + r.xp : '';
    if (restored || payout) notify([restored ? '이전 저장본 복구 완료' : '', payout].filter(Boolean).join(' · '));
  }
  const hide = () => {
    pageVisible = false;
    sync();
  };
  const show = () => {
    pageVisible = true;
    sync();
  };
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', hide);
  window.addEventListener('pageshow', show);
  const listener = CapApp.addListener('appStateChange', ({ isActive }) => {
    nativeActive = isActive;
    sync();
  });
  const timer = window.setInterval(() => useGameStore.getState().checkpoint(), 15000);

  sync();
  return () => {
    disposed = true;
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', sync);
    window.removeEventListener('pagehide', hide);
    window.removeEventListener('pageshow', show);
    void listener.then((h) => h.remove());
  };
}
