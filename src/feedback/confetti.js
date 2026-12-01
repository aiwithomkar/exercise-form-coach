/**
 * Simple canvas confetti effect for perfect reps.
 * Creates particles that burst from center and fall with gravity.
 */

const PARTICLE_COUNT = 60;
const GRAVITY = 0.15;
const FRICTION = 0.98;
const COLORS = ['#00ff88', '#00d4ff', '#ffaa00', '#ff3344', '#e8e8f0', '#00ff88'];

let particles = [];
let animId = null;
let confettiCanvas = null;
let confettiCtx = null;

function createParticle(x, y) {
  const angle = Math.random() * Math.PI * 2;
  const speed = 4 + Math.random() * 8;
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed - 4,
    size: 3 + Math.random() * 5,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    rotation: Math.random() * 360,
    rotSpeed: (Math.random() - 0.5) * 12,
    alpha: 1,
    life: 80 + Math.random() * 40,
    age: 0,
    shape: Math.random() > 0.5 ? 'rect' : 'circle',
  };
}

function ensureCanvas() {
  if (confettiCanvas) return;
  confettiCanvas = document.createElement('canvas');
  confettiCanvas.id = 'confetti-canvas';
  confettiCanvas.style.cssText =
    'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:9999;';
  document.body.appendChild(confettiCanvas);
}

function resizeCanvas() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
}

function animate() {
  if (particles.length === 0) {
    if (confettiCanvas) {
      confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
    animId = null;
    return;
  }

  animId = requestAnimationFrame(animate);
  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age++;
    p.vy += GRAVITY;
    p.vx *= FRICTION;
    p.vy *= FRICTION;
    p.x += p.vx;
    p.y += p.vy;
    p.rotation += p.rotSpeed;
    p.alpha = Math.max(0, 1 - p.age / p.life);

    if (p.alpha <= 0 || p.y > confettiCanvas.height + 20) {
      particles.splice(i, 1);
      continue;
    }

    confettiCtx.save();
    confettiCtx.translate(p.x, p.y);
    confettiCtx.rotate((p.rotation * Math.PI) / 180);
    confettiCtx.globalAlpha = p.alpha;
    confettiCtx.fillStyle = p.color;

    if (p.shape === 'rect') {
      confettiCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
    } else {
      confettiCtx.beginPath();
      confettiCtx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
      confettiCtx.fill();
    }

    confettiCtx.restore();
  }
}

/**
 * Fire a confetti burst from the center of the screen.
 */
export function fireConfetti() {
  ensureCanvas();
  resizeCanvas();
  confettiCtx = confettiCanvas.getContext('2d');

  const cx = confettiCanvas.width / 2;
  const cy = confettiCanvas.height / 2;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push(createParticle(cx, cy));
  }

  if (!animId) {
    animate();
  }
}
