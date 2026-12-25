import { useEffect, useRef, useState } from 'react';
import { startTicking } from '../lib/tick';
import { formatHour, readMoment } from '../lib/timeline';

/** The hour of the page, in step with the hands, and the ticking switch. */
export const PageClock = () => {
  const label = useRef<HTMLSpanElement>(null);
  const [sound, setSound] = useState(false);

  useEffect(() => {
    let last = '';
    let frame = 0;
    const update = () => {
      frame = 0;
      const text = formatHour(readMoment().hours);
      if (text !== last && label.current) label.current.textContent = last = text;
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  useEffect(() => (sound ? startTicking() : undefined), [sound]);

  return (
    <div className="page-clock">
      <span className="hour" ref={label} aria-hidden="true">06h10</span>
      <button type="button" aria-pressed={sound} onClick={() => setSound(!sound)}>
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
          <path d="M3 8v4h3l4 3.5v-11L6 8z" fill="currentColor" />
          {sound ? (
            <path d="M12.5 7a4 4 0 0 1 0 6M14.8 4.8a7 7 0 0 1 0 10.4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          ) : (
            <path d="m13 8 4 4m0-4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          )}
        </svg>
        Tique-taque
      </button>
    </div>
  );
};
