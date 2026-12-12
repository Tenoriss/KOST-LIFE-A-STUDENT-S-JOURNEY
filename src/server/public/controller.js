(() => {
  const token = new URLSearchParams(location.search).get('token') || '';
  const statusEl = document.getElementById('status');
  const statusText = document.getElementById('status-text');
  const latencyEl = document.getElementById('latency');
  const stick = document.getElementById('stick');
  const knob = stick.querySelector('.knob');
  const buttons = [...document.querySelectorAll('.ctl-btn')];

  let socket = null;
  let move = { x: 0, y: 0 };
  let pressed = {};
  let lastSent = 0;
  let reconnectDelay = 900;
  let desktopConnected = false;

  function setStatus(text, online) {
    statusText.textContent = text;
    statusEl.classList.toggle('online', Boolean(online));
  }

  function send(force) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (!force && now - lastSent < 45) return;
    lastSent = now;
    socket.send(JSON.stringify({ type: 'input', state: { move, buttons: pressed, timestamp: Date.now() } }));
  }

  function connect() {
    setStatus('Connecting…', false);
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    socket = new WebSocket(`${scheme}://${location.host}/ws?token=${encodeURIComponent(token)}&role=phone`);
    socket.onopen = () => {
      reconnectDelay = 900;
      setStatus('Waiting for desktop…', false);
    };
    socket.onmessage = (event) => {
      let message;
      try { message = JSON.parse(event.data); } catch { return; }
      if (message.type === 'desktop-connected') {
        desktopConnected = true;
        setStatus('Desktop connected', true);
        latencyEl.textContent = 'LIVE';
      }
    };
    socket.onclose = () => {
      desktopConnected = false;
      setStatus('Reconnecting…', false);
      setTimeout(connect, reconnectDelay);
      reconnectDelay = Math.min(4000, reconnectDelay * 1.6);
    };
    socket.onerror = () => socket.close();
  }

  function stickTo(event) {
    const rect = stick.getBoundingClientRect();
    let dx = (event.clientX - rect.left) / rect.width - 0.5;
    let dy = (event.clientY - rect.top) / rect.height - 0.5;
    const length = Math.hypot(dx, dy);
    if (length > 0.5) {
      dx = (dx / length) * 0.5;
      dy = (dy / length) * 0.5;
    }
    move = { x: Math.abs(dx) < 0.08 ? 0 : dx * 2, y: Math.abs(dy) < 0.08 ? 0 : dy * 2 };
    knob.style.transform = `translate(-50%, -50%) translate(${dx * 92}px, ${dy * 92}px)`;
    send(false);
  }

  let dragging = false;
  stick.addEventListener('pointerdown', (event) => {
    dragging = true;
    stick.setPointerCapture(event.pointerId);
    stickTo(event);
    event.preventDefault();
  });
  stick.addEventListener('pointermove', (event) => {
    if (dragging) stickTo(event);
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    move = { x: 0, y: 0 };
    knob.style.transform = 'translate(-50%, -50%)';
    send(true);
  };
  stick.addEventListener('pointerup', release);
  stick.addEventListener('pointercancel', release);

  for (const btn of buttons) {
    const key = btn.dataset.btn;
    const press = (event) => {
      event.preventDefault();
      pressed[key] = true;
      btn.classList.add('pressed');
      if (navigator.vibrate) navigator.vibrate(key === 'A' ? 14 : 8);
      send(true);
    };
    const lift = (event) => {
      if (event) event.preventDefault();
      pressed[key] = false;
      btn.classList.remove('pressed');
      send(true);
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', lift);
    btn.addEventListener('pointercancel', lift);
    btn.addEventListener('pointerleave', lift);
    btn.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  window.addEventListener('blur', () => {
    pressed = {};
    move = { x: 0, y: 0 };
    for (const btn of buttons) btn.classList.remove('pressed');
    send(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pressed = {};
      move = { x: 0, y: 0 };
      send(true);
    }
  });

  connect();
})();
