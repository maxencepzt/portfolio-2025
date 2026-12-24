import { useEffect, useRef } from 'react';
import posthog from 'posthog-js';

/**
 * Sends `<kind>_viewed`, then `<kind>_time_spent` when the returned function
 * runs. A hidden tab also closes the count: it may never come back, and the
 * time spent elsewhere is not reading time. One view can therefore send
 * several durations, to be summed.
 */
export function trackView(kind: 'section' | 'project', name: string) {
  let since = Date.now();
  posthog.capture(`${kind}_viewed`, { [kind]: name });

  // Not queued: on a closing page, this runs after the SDK's last flush.
  const send = () =>
    posthog.capture(
      `${kind}_time_spent`,
      { [kind]: name, duration_ms: Date.now() - since },
      { send_instantly: true, transport: 'sendBeacon' }
    );
  const onVisibility = () => {
    if (document.hidden) send();
    else since = Date.now();
  };
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    if (!document.hidden) send();
  };
}

/** A one-pixel line across the upper third: one block at a time crosses it. */
export const READING_LINE = { rootMargin: '-33% 0px -66.9% 0px' };

/** Tracks the time a project stays on the reading line. */
export function useProjectView<T extends HTMLElement>(project: string) {
  const ref = useRef<T>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      stop?.();
      stop = entry.isIntersecting ? trackView('project', project) : undefined;
    }, READING_LINE);
    observer.observe(ref.current!);
    return () => {
      observer.disconnect();
      stop?.();
    };
  }, [project]);

  return ref;
}
