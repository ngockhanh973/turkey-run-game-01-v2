// Second Helping — keyboard and mouse, turned into a clean per-frame state.
// One job: held keys for movement, edge-triggered taps for one-shot moves
// (a fast tap on SPACE or Q must never be swallowed by a held-key read).

export function makeKeys(canvas) {
  const held = new Set();
  const tapped = new Set();
  const pointer = { x: 0, y: 0, clicked: false, down: false };

  // Normalise everything to lower case: 'Shift' must read as 'shift',
  // 'ArrowLeft' as 'arrowleft', 'M' as 'm' — the game checks lower-case
  // names everywhere, and a capital letter would silently break sprint.
  function nameOf(e) {
    return e.key.toLowerCase();
  }

  window.addEventListener('keydown', (e) => {
    const k = nameOf(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (!held.has(k)) tapped.add(k);
    held.add(k);
  });
  window.addEventListener('keyup', (e) => held.delete(nameOf(e)));
  window.addEventListener('blur', () => held.clear());

  function track(e) {
    const r = canvas.getBoundingClientRect();
    pointer.x = (e.clientX - r.left) * (canvas.width / r.width);
    pointer.y = (e.clientY - r.top) * (canvas.height / r.height);
  }

  canvas.addEventListener('mousemove', track);
  canvas.addEventListener('mousedown', (e) => {
    track(e);
    pointer.down = true;
    pointer.clicked = true;
  });
  window.addEventListener('mouseup', () => { pointer.down = false; });

  return {
    held,
    tapped,
    pointer,
    down(...keys) { return keys.some((k) => held.has(k)); },
    hit(...keys) { return keys.some((k) => tapped.has(k)); },
    // Normalised WASD / arrows vector, for the movement code.
    steer() {
      let x = 0;
      let y = 0;
      if (this.down('a', 'arrowleft')) x -= 1;
      if (this.down('d', 'arrowright')) x += 1;
      if (this.down('w', 'arrowup')) y -= 1;
      if (this.down('s', 'arrowdown')) y += 1;
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },
    endTurn() { tapped.clear(); pointer.clicked = false; },
  };
}

// A rectangle the renderer registers each frame; the game asks whether the
// pointer just clicked inside it. Pure data, no DOM involved.
export function insideButton(pointer, rect) {
  return pointer.clicked
    && pointer.x >= rect.x && pointer.x <= rect.x + rect.w
    && pointer.y >= rect.y && pointer.y <= rect.y + rect.h;
}
