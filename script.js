(function() {
  const EDGE_TABLE = [[],[[0,3]],[[0,1]],[[1,3]],[[1,2]],[[0,1],[2,3]],[[0,2]],[[2,3]],[[2,3]],[[0,2]],[[0,3],[1,2]],[[1,2]],[[1,3]],[[0,1]],[[0,3]],[]];

  let CONFIG = {
    cellSize: 48,
    trailEffect: 0.6,
    animationSpeed: 0.01,
    baseBlobCount: 2,
    colors: [
      'rgba(255, 0, 0, 0.5)',
      'rgba(255, 204, 0, 0.4)',
      'rgba(255, 255, 255, 0.15)',
      'rgba(20, 20, 20, 0.4)'
    ],
    lineWidth: 1.5,
    maxBlobs: 5,
    waveInterference: true,
    minSpeed: 0.001,
    maxSpeed: 0.4,
    bounceDamping: 0.78
  };

  function loadColors() {
    const input = document.getElementById('colorInput');
    if (input) CONFIG.colors = input.value.split(',').map(c => c.trim());
  }

  function applyPanelOpacity() {
    const input = document.getElementById('opacityInput');
    if (input) document.documentElement.style.setProperty('--panel-opacity', input.value);
  }

  const applyBtn = document.getElementById('applyConfig');
  if (applyBtn) {
    applyBtn.addEventListener('click', () => {
      loadColors();
      applyPanelOpacity();
    });
  }

  loadColors();
  applyPanelOpacity();

  const canvas = document.getElementById('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let cols, rows, grid;
  let centers = [];
  let time = 0, last = performance.now(), shift = false;

  function init() {
    resize();
    addInitial();
    setup();
    requestAnimationFrame(loop);
  }

  function resize() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    cols = Math.ceil(canvas.width / CONFIG.cellSize) + 1;
    rows = Math.ceil(canvas.height / CONFIG.cellSize) + 1;
    grid = new Float32Array(cols * rows);
  }

  function addInitial() {
    for (let i = 0; i < CONFIG.baseBlobCount; i++) {
      addBlob(Math.random() * canvas.width, Math.random() * canvas.height, true);
    }
  }

  function addBlob(x, y, r) {
    if (centers.length >= CONFIG.maxBlobs) return;
    centers.push({
      x, y,
      freq: r ? 0.03 + Math.random() * 0.04 : 0.04,
      amp: r ? 25 + Math.random() * 35 : 30,
      color: CONFIG.colors[centers.length % CONFIG.colors.length] || '#00ffcc',
      direction: Math.random() * Math.PI * 2,
      speed: CONFIG.minSpeed + Math.random() * (CONFIG.maxSpeed - CONFIG.minSpeed)
    });
  }

  function clearAll() {
    centers = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function compute(t) {
    const cs = CONFIG.cellSize;
    let k = 0;
    centers.forEach(c => {
      c.x += Math.cos(c.direction) * c.speed;
      c.y += Math.sin(c.direction) * c.speed;
      if (c.x < 0 || c.x > canvas.width) {
        c.direction = Math.PI - c.direction;
        c.x = Math.max(0, Math.min(c.x, canvas.width));
        c.speed *= CONFIG.bounceDamping;
        if (c.speed < CONFIG.minSpeed) c.speed = CONFIG.minSpeed;
      }
      if (c.y < 0 || c.y > canvas.height) {
        c.direction = -c.direction;
        c.y = Math.max(0, Math.min(c.y, canvas.height));
        c.speed *= CONFIG.bounceDamping;
        if (c.speed < CONFIG.minSpeed) c.speed = CONFIG.minSpeed;
      }
    });

    for (let j = 0; j < rows; j++) {
      const y = j * cs;
      for (let i = 0; i < cols; i++) {
        let s = 0;
        centers.forEach(c => {
          const dist = Math.hypot(i * cs - c.x, y - c.y);
          s += Math.sin(dist * c.freq - t) * c.amp;
          if (CONFIG.waveInterference) {
            centers.forEach(other => {
              if (c !== other) {
                const otherDist = Math.hypot(i * cs - other.x, y - other.y);
                const interference = Math.sin(otherDist * other.freq - t * 1.3) * other.amp * 0.3;
                s += interference * Math.max(0, 1 - Math.abs(dist - otherDist) / 200);
              }
            });
          }
        });
        grid[k++] = s;
      }
    }
  }

  function draw(level, color) {
    ctx.save();
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(26, 26, 26, 0.1)');
    ctx.strokeStyle = gradient;
    ctx.lineWidth = CONFIG.lineWidth;
    ctx.shadowColor = color;
    ctx.shadowBlur = 0.211;
    ctx.lineJoin = 'round';
    const cs = CONFIG.cellSize;
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < cols - 1; i++) {
        const idx = j * cols + i;
        let m = 0;
        if (grid[idx] > level) m |= 1;
        if (grid[idx + 1] > level) m |= 2;
        if (grid[idx + cols + 1] > level) m |= 4;
        if (grid[idx + cols] > level) m |= 8;
        if (m === 0 || m === 15) continue;
        EDGE_TABLE[m].forEach(([e1, e2]) => {
          const p1 = interp(e1, i, j, level), p2 = interp(e2, i, j, level);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        });
      }
    }
    ctx.restore();
  }

  function interp(edge, i, j, level) {
    const idx = j * cols + i, cs = CONFIG.cellSize;
    let a, b, t;
    switch (edge) {
      case 0:
        a = grid[idx]; b = grid[idx + 1]; t = (level - a) / (b - a);
        return { x: (i + t) * cs, y: j * cs };
      case 1:
        a = grid[idx + 1]; b = grid[idx + 1 + cols]; t = (level - a) / (b - a);
        return { x: (i + 1) * cs, y: (j + t) * cs };
      case 2:
        a = grid[idx + cols]; b = grid[idx + 1 + cols]; t = (level - a) / (b - a);
        return { x: (i + t) * cs, y: (j + 1) * cs };
      case 3:
        a = grid[idx]; b = grid[idx + cols]; t = (level - a) / (b - a);
        return { x: i * cs, y: (j + t) * cs };
    }
  }

  function loop(now) {
    const dt = Math.min((now - last) / 16, 2);
    last = now;
    ctx.fillStyle = `rgba(5,5,5,${CONFIG.trailEffect})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (centers.length) {
      compute(time);
      centers.forEach((b, i) => {
        const lvl = Math.sin(time * 0.5 + i) * 3;
        draw(lvl, b.color);
      });
      time += CONFIG.animationSpeed * dt;
    }
    requestAnimationFrame(loop);
  }

  function setup() {
    window.addEventListener('resize', () => {
      resize();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    });
    document.body.addEventListener('click', e => {
      if (e.target.tagName === 'BODY' || e.target.tagName === 'CANVAS') {
        shift ? clearAll() : addBlob(e.clientX, e.clientY);
      }
    });
    window.addEventListener('keydown', e => shift = e.shiftKey);
    window.addEventListener('keyup', e => shift = e.shiftKey);
  }

  init();
})();
