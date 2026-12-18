/**
 * Links marked `data-to-top` (back-to-top, and nav links to the page you're
 * already on) point at #main. The browser handles the jump itself: it scrolls
 * to the top (smoothly, unless reduced motion is on) and moves focus to the
 * content. This only removes the "#main" it leaves in the address bar.
 */
export function scrollToTopLinks(): void {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-to-top]')) {
    link.addEventListener('click', () => {
      // The jump happens after click handlers run, so tidy up just after it.
      setTimeout(() => {
        if (location.hash === '#main') history.replaceState(history.state, '', location.pathname + location.search);
      });
    });
  }
}
