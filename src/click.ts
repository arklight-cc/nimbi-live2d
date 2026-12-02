/**
 * Clicks through the empty parts of her window: as the mouse moves over the window (the desktop still tells
 * the page while clicks go through), the model says whether it is under the pointer, and the desktop lets
 * clicks through or takes them. Only on a change.
 */

/** What the desktop gives the page for it. */
export interface ClickHost {
  /** true: the window takes the mouse (the pointer is on her); false: clicks go through to what is under. */
  setInteractive(on: boolean): void;
}

export function clickThrough(hit: (x: number, y: number) => boolean, host: ClickHost, target: Pick<Window, 'addEventListener'> = window): void {
  let on = false;
  const check = (x: number, y: number) => {
    const now = hit(x, y);
    if (now === on) return;
    on = now;
    host.setInteractive(now);
  };
  target.addEventListener('mousemove', (e) => {
    const m = e as MouseEvent;
    check(m.clientX, m.clientY);
  });
  // leaving the window: nothing of her under the pointer
  target.addEventListener('mouseout', (e) => {
    if (!(e as MouseEvent).relatedTarget) check(-1, -1);
  });
}
