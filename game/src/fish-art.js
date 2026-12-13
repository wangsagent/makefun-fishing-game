// Paints each species as a layered canvas silhouette: body, tail, fins,
// markings, eye. `len` is nose-to-tail in pixels, `dir` is +1 or -1,
// `swim` is a phase so tails beat and bodies flex while they move.

function hsl(h, s, l, a = 1) {
  return `hsla(${h}, ${s}%, ${l}%, ${a})`;
}

// Body outline per shape family: returns half-height profile points.
function bodyProfile(shape) {
  switch (shape) {
    case 'disc': return { h: 0.40, nose: 0.30, tailBase: 0.15 };
    case 'pike': return { h: 0.17, nose: 0.10, tailBase: 0.09 };
    case 'catfish': return { h: 0.27, nose: 0.30, tailBase: 0.10 };
    case 'sturgeon': return { h: 0.24, nose: 0.16, tailBase: 0.11 };
    case 'minnow': return { h: 0.20, nose: 0.16, tailBase: 0.08 };
    default: return { h: 0.30, nose: 0.24, tailBase: 0.12 };
  }
}

export function drawFish(g, sp, x, y, len, dir, swim, opts = {}) {
  const alpha = opts.alpha ?? 1;
  const silhouette = opts.silhouette ?? false;
  const prof = bodyProfile(sp.shape);
  const flex = Math.sin(swim) * len * 0.035;
  const tailBeat = Math.sin(swim - 0.9) * len * 0.16;
  const hue = sp.hue;

  g.save();
  g.translate(x, y);
  g.scale(dir, 1);
  g.globalAlpha = alpha;

  const bodyTop = silhouette ? 'rgba(16,34,58,0.92)' : hsl(hue, 62, 46);
  const bodyLow = silhouette ? 'rgba(16,34,58,0.92)' : hsl(hue, 55, 68);
  const finCol = silhouette ? 'rgba(16,34,58,0.85)' : hsl(hue, 70, 38, 0.85);

  // Tail fin, beating against the swim phase.
  const tx = -len * 0.42;
  const tailH = len * (sp.shape === 'disc' ? 0.26 : 0.28);
  g.fillStyle = finCol;
  g.beginPath();
  g.moveTo(tx, flex * 0.6);
  g.quadraticCurveTo(tx - len * 0.16, -tailH + tailBeat, tx - len * 0.20, -tailH * 0.92 + tailBeat);
  g.quadraticCurveTo(tx - len * 0.10, tailBeat * 0.7, tx - len * 0.20, tailH * 0.92 + tailBeat);
  g.quadraticCurveTo(tx - len * 0.16, tailH + tailBeat, tx, flex * 0.6);
  g.fill();

  // Body: a smooth lens from nose to tail base, flexed mid-way.
  const grad = g.createLinearGradient(0, -len * prof.h, 0, len * prof.h);
  grad.addColorStop(0, bodyTop);
  grad.addColorStop(0.55, silhouette ? bodyTop : hsl(hue, 58, 56));
  grad.addColorStop(1, bodyLow);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(len * 0.5, 0);
  g.bezierCurveTo(len * 0.34, -len * prof.nose, len * 0.05, -len * prof.h, -len * 0.22, -len * prof.h * 0.72 + flex);
  g.quadraticCurveTo(tx, -len * prof.tailBase + flex * 0.6, tx, flex * 0.6);
  g.quadraticCurveTo(tx, len * prof.tailBase + flex * 0.6, -len * 0.22, len * prof.h * 0.72 + flex);
  g.bezierCurveTo(len * 0.05, len * prof.h, len * 0.34, len * prof.nose, len * 0.5, 0);
  g.fill();

  if (!silhouette) paintMarkings(g, sp, len, prof, flex);

  // Dorsal fin.
  g.fillStyle = finCol;
  g.beginPath();
  const dorsalTall = sp.shape === 'perch' ? 0.11 : 0.07;
  g.moveTo(len * 0.16, -len * prof.h * 0.92);
  g.quadraticCurveTo(-len * 0.02, -len * (prof.h + dorsalTall), -len * 0.20, -len * prof.h * 0.70 + flex);
  g.quadraticCurveTo(-len * 0.02, -len * prof.h * 0.86, len * 0.16, -len * prof.h * 0.92);
  g.fill();

  // Pectoral fin, paddling.
  const paddle = Math.sin(swim * 1.4) * 0.35;
  g.save();
  g.translate(len * 0.20, len * prof.h * 0.42);
  g.rotate(0.7 + paddle);
  g.beginPath();
  g.ellipse(len * 0.07, 0, len * 0.10, len * 0.045, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Gill curve and eye.
  if (!silhouette) {
    g.strokeStyle = hsl(hue, 45, 34, 0.55);
    g.lineWidth = Math.max(1, len * 0.014);
    g.beginPath();
    g.arc(len * 0.30, 0, len * prof.h * 0.78, -1.15, 1.15);
    g.stroke();
    g.fillStyle = '#fff8ea';
    g.beginPath();
    g.arc(len * 0.38, -len * prof.h * 0.30, len * 0.045, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#17233c';
    g.beginPath();
    g.arc(len * 0.395, -len * prof.h * 0.30, len * 0.024, 0, Math.PI * 2);
    g.fill();
  }

  // Catfish whiskers / sturgeon scutes / koi barbels.
  if (sp.shape === 'catfish' || sp.shape === 'koi') {
    g.strokeStyle = silhouette ? 'rgba(16,34,58,0.9)' : hsl(hue, 40, 30, 0.8);
    g.lineWidth = Math.max(1, len * 0.012);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(len * 0.48, s * len * 0.04);
      g.quadraticCurveTo(len * 0.62, s * len * 0.16, len * 0.58, s * len * 0.30 + Math.sin(swim + s) * 2);
      g.stroke();
    }
  }
  if (sp.shape === 'sturgeon' && !silhouette) {
    g.fillStyle = hsl(hue, 30, 78, 0.9);
    for (let i = 0; i < 6; i++) {
      const sx = len * (0.28 - i * 0.11);
      g.beginPath();
      g.moveTo(sx, -len * prof.h * 0.55);
      g.lineTo(sx - len * 0.035, -len * prof.h * 0.30);
      g.lineTo(sx + len * 0.035, -len * prof.h * 0.30);
      g.closePath();
      g.fill();
    }
  }

  g.restore();
}

function paintMarkings(g, sp, len, prof, flex) {
  const hue = sp.hue;
  g.save();
  // Clip to the body lens so stripes never spill into the water.
  g.beginPath();
  g.moveTo(len * 0.5, 0);
  g.bezierCurveTo(len * 0.34, -len * prof.nose, len * 0.05, -len * prof.h, -len * 0.22, -len * prof.h * 0.72 + flex);
  g.quadraticCurveTo(-len * 0.42, 0, -len * 0.22, len * prof.h * 0.72 + flex);
  g.bezierCurveTo(len * 0.05, len * prof.h, len * 0.34, len * prof.nose, len * 0.5, 0);
  g.clip();

  if (sp.id === 'perch' || sp.id === 'pike') {
    g.fillStyle = hsl(hue, 55, 26, 0.5);
    for (let i = 0; i < 5; i++) {
      const bx = len * (0.24 - i * 0.13);
      g.beginPath();
      g.ellipse(bx, flex * (i / 5), len * 0.035, len * prof.h * 1.05, 0.18, 0, Math.PI * 2);
      g.fill();
    }
  } else if (sp.id === 'koi' || sp.id === 'king') {
    const patches = [[0.22, -0.12, 0.16], [-0.02, 0.10, 0.20], [-0.26, -0.06, 0.14], [0.36, 0.08, 0.10]];
    g.fillStyle = sp.id === 'king' ? hsl(38, 90, 52, 0.95) : hsl(8, 82, 52, 0.9);
    if (sp.id === 'king') {
      g.fillRect(-len * 0.5, -len * 0.5, len, len);
      g.fillStyle = hsl(46, 95, 66, 0.9);
    }
    for (const [px, py, pr] of patches) {
      g.beginPath();
      g.ellipse(len * px, len * py + flex * 0.5, len * pr, len * pr * 0.72, 0.4, 0, Math.PI * 2);
      g.fill();
    }
  } else if (sp.id === 'trout' || sp.id === 'moonfish') {
    g.fillStyle = hsl(hue, 70, 82, 0.85);
    const dots = [[0.3, -0.1], [0.16, 0.06], [0.02, -0.14], [-0.12, 0.02], [-0.26, -0.08], [0.24, 0.14], [-0.04, 0.16]];
    for (const [px, py] of dots) {
      g.beginPath();
      g.arc(len * px, len * py + flex * 0.5, len * 0.028, 0, Math.PI * 2);
      g.fill();
    }
    if (sp.id === 'trout') {
      g.fillStyle = hsl(340, 65, 62, 0.45);
      g.fillRect(-len * 0.45, -len * 0.035 + flex * 0.5, len * 0.92, len * 0.07);
    }
  } else if (sp.id === 'sunfish') {
    g.fillStyle = hsl(16, 85, 55, 0.75);
    g.beginPath();
    g.ellipse(len * 0.18, len * 0.10, len * 0.20, len * 0.26, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = hsl(200, 70, 45, 0.6);
    g.lineWidth = len * 0.02;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(len * (0.28 - i * 0.16), 0, len * 0.34, -1.2, 1.2);
      g.stroke();
    }
  } else if (sp.id === 'minnow') {
    g.fillStyle = hsl(45, 95, 70, 0.8);
    g.fillRect(-len * 0.45, -len * 0.03, len * 0.95, len * 0.06);
  } else if (sp.id === 'catfish') {
    g.fillStyle = hsl(hue, 35, 72, 0.5);
    g.beginPath();
    g.ellipse(0, len * prof.h * 0.55, len * 0.42, len * prof.h * 0.6, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

// A small leaping silhouette for the title screen.
export function drawLeapingFish(g, sp, x, y, len, angle, swim) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  drawFish(g, sp, 0, 0, len, 1, swim);
  g.restore();
}
