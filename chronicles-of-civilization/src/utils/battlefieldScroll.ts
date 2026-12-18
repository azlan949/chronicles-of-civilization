/**
 * Smoothly scrolls the active War Zone scrollable container to reveal a battlefield
 * upon explicit battle-start transitions, accounting for header margins and skipping
 * redundant scrolls when the battlefield is already comfortably visible.
 */
export function scrollBattlefieldIntoView(
  target: HTMLElement | null,
  topPaddingPx = 14
): void {
  if (!target || typeof window === 'undefined') return;

  const attemptScroll = (retriesLeft: number) => {
    if (!target.isConnected) return;
    const targetRect = target.getBoundingClientRect();
    if ((targetRect.height < 60 || targetRect.width < 60) && retriesLeft > 0) {
      window.requestAnimationFrame(() => attemptScroll(retriesLeft - 1));
      return;
    }

    const scrollParent = target.closest('.overflow-y-auto') as HTMLElement | null;
    if (!scrollParent) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const parentRect = scrollParent.getBoundingClientRect();
    const visibleTop = Math.max(targetRect.top, parentRect.top);
    const visibleBottom = Math.min(targetRect.bottom, parentRect.bottom);
    const visibleHeight = Math.max(0, visibleBottom - visibleTop);
    const requiredVisible = Math.min(targetRect.height, parentRect.height) * 0.9;

    // Do not scroll unnecessarily if the battlefield is already in full view
    if (targetRect.top >= parentRect.top - 8 && visibleHeight >= requiredVisible) {
      return;
    }

    const desiredScrollTop =
      scrollParent.scrollTop + (targetRect.top - parentRect.top) - topPaddingPx;
    scrollParent.scrollTo({
      top: Math.max(0, desiredScrollTop),
      behavior: 'smooth',
    });
  };

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => attemptScroll(4));
  });
}
