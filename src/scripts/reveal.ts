/**
 * Fades sections in as they scroll into view. Elements opt in with
 * `data-reveal`; CSS hides them only when the `js` class is present, so if
 * this script never runs the content is simply shown.
 */
export function revealOnScroll(): void {
  const items = document.querySelectorAll<HTMLElement>('[data-reveal]');
  const show = (el: Element) => el.classList.add('is-revealed');

  if (!('IntersectionObserver' in window)) {
    items.forEach(show);
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        show(entry.target);
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.05 },
  );
  items.forEach((el) => observer.observe(el));
}
