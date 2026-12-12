import { createGame } from './neon-drift.mjs';
import { mountNeonDrift } from './neon-drift.render.mjs';

const canvas = document.getElementById('track');
const start = document.getElementById('start');
const left = document.getElementById('left');
const right = document.getElementById('right');
const game = createGame();
let bridge = null;

function send(type) {
  if (bridge) window.parent.postMessage({ type, nonce: bridge.nonce }, bridge.origin);
}

window.addEventListener('message', (event) => {
  if (window.parent === window || event.source !== window.parent || event.origin !== location.origin) return;
  const { type, nonce } = event.data || {};
  if (type !== 'bridge:hello' || typeof nonce !== 'string' || !/^[a-f0-9]{32}$/.test(nonce)) return;
  if (bridge && bridge.nonce !== nonce) return;
  bridge = { nonce, origin: event.origin };
  send('game9k:ready');
  if (game.state.phase === 'playing') send('game9k:run-start');
});

const renderer = mountNeonDrift({
  canvas, game, keyboardTarget: canvas,
  onEvent(event) {
    if (event.type === 'run.start') {
      start.textContent = 'Đang đua';
      start.disabled = true;
      left.disabled = right.disabled = false;
      send('game9k:run-start');
    } else if (event.type === 'run.end') {
      start.textContent = 'Chơi lại';
      start.disabled = false;
      left.disabled = right.disabled = true;
      send('game9k:run-end');
    }
  },
});

start.addEventListener('click', () => {
  if (game.state.phase !== 'playing') game.start();
  canvas.focus();
});
left.addEventListener('click', () => game.steer(-1));
right.addEventListener('click', () => game.steer(1));
renderer.start();
start.textContent = 'Bắt đầu đua';
start.disabled = false;
