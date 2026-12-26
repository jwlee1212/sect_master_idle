import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/typography.css';
import './styles/animations.css';
import './styles/ui-kit.css';
import './styles/battle.css';
import './styles/screens.css';
import { App } from './ui/App';
import { bindStorage, useGameStore } from './store/gameStore';
import { platformStorage } from './services/platformStorage';

async function start() {
  const storage = await platformStorage(() => useGameStore.setState({ status: 'failed' }));
  bindStorage(storage);
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
void start();
