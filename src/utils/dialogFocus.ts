/**
 * App-wide focus management for modal dialogs.
 *
 * Any element rendered with role="dialog" and aria-modal="true" gets:
 *  - focus moved inside it when it opens,
 *  - Tab / Shift+Tab kept inside it while it is the top-most dialog,
 *  - focus returned to the element that opened it when it closes.
 * Components only need the two attributes; no refs or wrappers.
 */
const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

type OpenDialog = { el: HTMLElement; restoreTo: HTMLElement | null };

let installed = false;

export function installDialogFocusManager(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;

  const stack: OpenDialog[] = [];
  const isVisible = (el: Element) => el.getClientRects().length > 0;
  const focusablesIn = (root: HTMLElement) =>
    Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(isVisible);

  const focusInto = (el: HTMLElement) => {
    if (!el.isConnected || el.contains(document.activeElement)) return;
    const target = el.querySelector<HTMLElement>('[autofocus]') ?? focusablesIn(el)[0] ?? el;
    if (target === el && !el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  };

  const sync = () => {
    // Dialogs that closed: drop them, and hand focus back if the top one closed.
    for (let i = stack.length - 1; i >= 0; i--) {
      if (stack[i].el.isConnected) continue;
      const wasTop = i === stack.length - 1;
      const [closed] = stack.splice(i, 1);
      if (wasTop) {
        const next = stack[stack.length - 1];
        if (closed.restoreTo?.isConnected && (!next || next.el.contains(closed.restoreTo))) {
          closed.restoreTo.focus({ preventScroll: true });
        } else if (next) {
          focusInto(next.el);
        }
      }
    }
    // Dialogs that opened.
    document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]').forEach(el => {
      if (stack.some(d => d.el === el)) return;
      const active = document.activeElement;
      stack.push({ el, restoreTo: active instanceof HTMLElement && active !== document.body ? active : null });
      requestAnimationFrame(() => focusInto(el));
    });
  };

  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      sync();
    });
  }).observe(document.body, { childList: true, subtree: true });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || stack.length === 0) return;
    const top = stack[stack.length - 1].el;
    const items = focusablesIn(top);
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (!top.contains(active)) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  });
}
