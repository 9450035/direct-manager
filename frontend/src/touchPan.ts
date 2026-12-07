/**
 * One-finger drag on the org chart tree for touch screens. pms-ui-settings' OrgChartVisualTree pans only on mouse
 * events (onMouseDown/Move/Up on `.org-canvas-viewport`), so a touch drag there is replayed as those mouse events.
 * Taps are left alone (the browser's own click still fires), and so are buttons and fields inside the canvas.
 *
 * shortcut: a host-side bridge into a package's internals; drop it once OrgChartVisualTree uses pointer events.
 */
const VIEWPORT = '.org-canvas-viewport';
const CONTROLS = 'button, a, input, select, textarea, [role="button"]';

export function installOrgChartTouchPan(): void {
  let viewport: Element | null = null;

  const fire = (type: 'mousedown' | 'mousemove' | 'mouseup', touch: Touch) =>
    viewport?.dispatchEvent(
      new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: touch.clientX,
        clientY: touch.clientY,
        button: 0,
        buttons: type === 'mouseup' ? 0 : 1,
      }),
    );

  document.addEventListener(
    'touchstart',
    (e) => {
      const target = e.target as Element | null;
      if (e.touches.length !== 1 || !target?.closest) return;
      const found = target.closest(VIEWPORT);
      if (!found || target.closest(CONTROLS)) return;
      viewport = found;
      fire('mousedown', e.touches[0]);
    },
    { passive: true },
  );

  document.addEventListener(
    'touchmove',
    (e) => {
      if (!viewport) return;
      if (e.touches.length !== 1) {
        // a second finger (pinch): stop dragging and let the browser have it
        fire('mouseup', e.touches[0]);
        viewport = null;
        return;
      }
      e.preventDefault(); // the drag moves the tree, not the page
      fire('mousemove', e.touches[0]);
    },
    { passive: false },
  );

  const end = (e: TouchEvent) => {
    if (!viewport) return;
    fire('mouseup', e.changedTouches[0]);
    viewport = null;
  };
  document.addEventListener('touchend', end);
  document.addEventListener('touchcancel', end);
}
