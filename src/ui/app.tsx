import { CelebrationHost } from './components/Celebration';
import { DialogHost } from './components/DialogHost';
import { NavBar } from './components/NavBar';
import { Toasts } from './components/Toasts';
import { Services, useSnapshot, type AppServices } from './hooks';
import { DexScreen } from './screens/DexScreen';
import { HomeScreen } from './screens/HomeScreen';
import { OpenScreen } from './screens/open/OpenScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { StyleScreen } from './screens/StyleScreen';
import { TasksScreen } from './screens/TasksScreen';
import { WallScreen } from './screens/WallScreen';
import type { Route } from './store';
import './ui.css';

/** 开盒页以外的页面；开盒页一直挂着（3D 舞台不随切页重建） */
function Screen({ route }: { route: Exclude<Route, { name: 'open' }> }) {
  switch (route.name) {
    case 'dex':
      return <DexScreen />;
    case 'style':
      return <StyleScreen key={route.styleId} styleId={route.styleId} back={route.back} />;
    case 'wall':
      return <WallScreen />;
    case 'home':
      return <HomeScreen />;
    case 'tasks':
      return <TasksScreen />;
    case 'settings':
      return <SettingsScreen back={route.back} />;
  }
}

function Shell() {
  const { route, immersive } = useSnapshot();
  return (
    <div class={`mz-app${immersive ? ' immersive' : ''}`} data-route={route.name}>
      <OpenScreen active={route.name === 'open'} />
      {route.name !== 'open' && (
        <main class="mz-body">
          <Screen route={route} />
        </main>
      )}
      <NavBar />
      <CelebrationHost />
      <DialogHost />
      <Toasts />
    </div>
  );
}

export function App({ services }: { services: AppServices }) {
  return (
    <Services.Provider value={services}>
      <Shell />
    </Services.Provider>
  );
}
