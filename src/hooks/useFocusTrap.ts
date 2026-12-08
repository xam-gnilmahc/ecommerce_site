import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keeps keyboard focus inside an open dialog: Tab / Shift+Tab wrap around the
 * dialog's own controls, and focus returns to the trigger when it closes.
 * `restoreFocus` can return false for closes that move to another page, where
 * handing focus back to the old trigger would leave a ring on it.
 */
export default function useFocusTrap(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  options: { restoreFocus?: () => boolean } = {}
): void {
  const restoreFocus = useRef(options.restoreFocus);
  restoreFocus.current = options.restoreFocus;

  useEffect(() => {
    const node = ref.current;
    if (!active || !node) return;

    const activeEl = document.activeElement as HTMLElement | null;
    // only hand focus back to something that lives outside the dialog
    const previouslyFocused = activeEl && !node.contains(activeEl) ? activeEl : null;

    const focusable = () =>
      Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null
      );

    (focusable()[0] ?? node).focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;

      const items = focusable();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;

      if (event.shiftKey) {
        if (current === first || !node.contains(current)) {
          event.preventDefault();
          last.focus();
        }
      } else if (current === last || !node.contains(current)) {
        event.preventDefault();
        first.focus();
      }
    };

    node.addEventListener('keydown', onKeyDown);
    return () => {
      node.removeEventListener('keydown', onKeyDown);
      if (restoreFocus.current?.() ?? true) previouslyFocused?.focus?.();
    };
  }, [ref, active]);
}
