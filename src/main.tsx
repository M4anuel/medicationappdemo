import { createRoot } from 'react-dom/client';
import DemoApp from './demo/DemoApp';
import { seedDemo } from './demo/seed';
import './styles/index.css';
const root = createRoot(document.getElementById('root')!);
try {
  seedDemo();
  root.render(<DemoApp />);
} catch {
  root.render(<main style={{ padding: 24 }}><h1>Browser storage is unavailable</h1>
    <p>Open the published demo directly in Safari or another browser and allow website storage, then reload.</p></main>);
}
