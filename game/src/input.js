// Keyboard + pointer input. Pointer positions are converted to the game's
// 1280x720 logical space by the renderer; this module just forwards events
// and normalises keys into named intents main.js understands.

export function createInput(canvas, renderer, handlers) {
  canvas.addEventListener('pointermove', (event) => {
    handlers.onHover(renderer.toLogical(event.clientX, event.clientY));
  });
  canvas.addEventListener('pointerdown', (event) => {
    handlers.onPointerDown(renderer.toLogical(event.clientX, event.clientY));
  });
  canvas.addEventListener('pointerup', (event) => {
    handlers.onPointerUp(renderer.toLogical(event.clientX, event.clientY));
  });
  canvas.addEventListener('pointerleave', () => handlers.onHover(null));

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    let intent = null;
    if (code.startsWith('Digit')) intent = { type: 'select', index: Number(code.slice(5)) - 1 };
    else if (code === 'KeyQ') intent = { type: 'lane', lane: 0 };
    else if (code === 'KeyW') intent = { type: 'lane', lane: 1 };
    else if (code === 'KeyE') intent = { type: 'lane', lane: 2 };
    else if (code === 'Space' || code === 'Enter') intent = { type: 'confirm' };
    else if (code === 'Escape' || code === 'KeyP') intent = { type: 'pause' };
    else if (code === 'KeyH') intent = { type: 'help' };
    else if (code === 'KeyM') intent = { type: 'mute' };
    else if (code === 'KeyR') intent = { type: 'restart' };
    else if (code === 'ArrowLeft') intent = { type: 'cycle', dir: -1 };
    else if (code === 'ArrowRight') intent = { type: 'cycle', dir: 1 };
    if (intent) {
      event.preventDefault();
      if (!event.repeat) handlers.onKey(intent);
    }
  });
}
