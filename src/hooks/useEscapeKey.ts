import { useEffect, useRef } from 'react';

// Open dialogs, oldest first. One shared listener, so a single key press can only reach the top one.
const openDialogs: { current: () => void }[] = [];

function onKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  openDialogs[openDialogs.length - 1]?.current();
}

/**
 * Calls `onEscape` when Escape is pressed while `active` is true and no dialog opened later is
 * still open. Used by modals and drawers so keyboard users can always dismiss them.
 */
export function useEscapeKey(active: boolean, onEscape: () => void): void {
  const handlerRef = useRef(onEscape);
  handlerRef.current = onEscape;

  useEffect(() => {
    if (!active) return;
    if (openDialogs.length === 0) window.addEventListener('keydown', onKeyDown);
    openDialogs.push(handlerRef);
    return () => {
      openDialogs.splice(openDialogs.lastIndexOf(handlerRef), 1);
      if (openDialogs.length === 0) window.removeEventListener('keydown', onKeyDown);
    };
  }, [active]);
}
