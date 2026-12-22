import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/source-serif-4';
import './styles.css';
import App from './App.tsx';
import Answer from './Answer.tsx';
import { readInvite } from '../core/link.ts';
addEventListener('hashchange', () => location.reload());
createRoot(document.getElementById('root')!).render(location.hash.startsWith('#q=') ? <Answer invite={readInvite(location.hash)} /> : <App />);
