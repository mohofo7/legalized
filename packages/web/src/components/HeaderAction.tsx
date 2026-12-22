'use client';
import { useEffect, useRef } from 'react';

/** The header's main action: a plain link over the hero, a filled button after it and on pages without a hero. */
export function HeaderAction() {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const bar = ref.current!.closest('header')!;
    const hero = document.querySelector('[data-hero]');
    if (!hero) {
      bar.toggleAttribute('data-past', true);
      return;
    }
    const io = new IntersectionObserver(([e]) => bar.toggleAttribute('data-past', !e!.isIntersecting), { rootMargin: '-66px 0px 0px 0px' });
    io.observe(hero);
    return () => io.disconnect();
  }, []);
  return (
    <a ref={ref} className="nav-cta" href="/#url">
      Scan a site
    </a>
  );
}
