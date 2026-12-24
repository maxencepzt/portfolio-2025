import { useEffect, useRef, useState } from 'react';
import posthog from 'posthog-js';
import { useI18n } from '../i18n';
import { READING_LINE, trackView } from '../lib/analytics';

const SECTIONS = ['hero', 'projects', 'experience', 'about', 'contact'];

const Nav = () => {
  const { t, locale, setLocale } = useI18n();
  const [active, setActive] = useState('hero');
  const nav = useRef<HTMLElement>(null);

  // The bar has no colour of its own: it repeats the colour fields that pass
  // behind it, so it hides the content without ever showing an edge.
  useEffect(() => {
    const bar = nav.current!;
    const page = getComputedStyle(document.body).backgroundColor;
    const fields = [...document.querySelectorAll('main .gutter')].map(
      (element) => {
        const { backgroundColor, color } = getComputedStyle(element);
        const clear = backgroundColor === 'rgba(0, 0, 0, 0)';
        return { element, color, fill: clear ? page : backgroundColor };
      }
    );
    const paint = () => {
      const { top, height } = bar.getBoundingClientRect();
      const stops: string[] = [];
      for (const { element, color, fill } of fields) {
        const rect = element.getBoundingClientRect();
        const from = rect.top - top;
        const to = rect.bottom - top;
        if (to <= 0 || from >= height) continue;
        stops.push(`${fill} ${from}px ${to}px`);
        if (from <= height / 2) bar.style.color = color;
      }
      bar.style.backgroundImage = `linear-gradient(${stops.join()})`;
    };
    // Fires once on observe, then whenever fonts or the language move things.
    const observer = new ResizeObserver(paint);
    observer.observe(document.body);
    addEventListener('scroll', paint, { passive: true });
    addEventListener('resize', paint);
    return () => {
      observer.disconnect();
      removeEventListener('scroll', paint);
      removeEventListener('resize', paint);
    };
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const entered = entries.find((entry) => entry.isIntersecting);
      if (entered) setActive(entered.target.id);
    }, READING_LINE);
    SECTIONS.forEach((id) => observer.observe(document.getElementById(id)!));
    return () => observer.disconnect();
  }, []);

  useEffect(() => trackView('section', active), [active]);

  const items = [
    { id: 'projects', label: t.nav.projects },
    { id: 'experience', label: t.nav.path },
    { id: 'contact', label: t.nav.contact },
  ];
  const other = locale === 'fr' ? 'en' : 'fr';

  return (
    <nav
      ref={nav}
      aria-label={t.nav.label}
      className="gutter fixed inset-x-0 bottom-0 z-30 flex justify-between border-t-2 pb-[env(safe-area-inset-bottom)] text-base font-semibold sm:top-0 sm:bottom-auto sm:justify-end sm:gap-8 sm:border-0 sm:pt-5 sm:pb-1 sm:text-lg"
    >
      {items.map(({ id, label }) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={active === id ? 'true' : undefined}
          onClick={() => posthog.capture('nav_item_clicked', { section: id })}
          className="flex h-14 items-center decoration-2 underline-offset-4 transition-[font-stretch,font-weight] duration-300 [font-stretch:88%] hover:underline aria-[current]:font-extrabold aria-[current]:[font-stretch:125%] sm:h-12"
        >
          {label}
        </a>
      ))}
      <button
        type="button"
        lang={other}
        aria-label={t.nav.switch_language}
        onClick={() => {
          posthog.capture('language_switched', { locale: other });
          setLocale(other);
        }}
        className="h-14 min-w-11 text-right uppercase decoration-2 underline-offset-4 [font-stretch:88%] hover:underline sm:h-12"
      >
        {other}
      </button>
    </nav>
  );
};

export default Nav;
