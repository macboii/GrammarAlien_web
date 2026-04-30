import { renderHub } from './ui/hub.js';
import { mountSmash } from './games/smash/smash.js';
import { mountPang } from './games/pang/pang.js';

const ROUTES = {
  '/': renderHub,
  '/play/smash': mountSmash,
  '/play/pang': mountPang,
  '/play/bobble': () => navigate('/'), // Phase 3
};

function getPath() {
  const hash = location.hash.replace('#', '') || '/';
  return hash.startsWith('/') ? hash : '/' + hash;
}

export function navigate(path) {
  location.hash = path;
}

function handleRoute() {
  const path = getPath();
  const handler = ROUTES[path] ?? ROUTES['/'];
  const app = document.getElementById('app');
  app.innerHTML = '';
  handler(app);
}

export function initRouter() {
  window.addEventListener('hashchange', handleRoute);
  handleRoute();
}
