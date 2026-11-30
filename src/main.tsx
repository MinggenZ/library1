import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.jsx';
import './styles/variables.css';
import './styles/library.css';

// Đăng ký Service Worker cho PWA (tự động cập nhật khi có phiên bản mới)
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
