import { prefersReducedMotion } from './scroll';

export const FIRST_HOUR = 6 + 10 / 60;
export const LAST_HOUR = 21;

type Stop = { id: string; top: number; bottom: number; middle: number };
export type Moment = { from: string; to: string; t: number; hours: number; scroll: number };

let stops: Stop[] = [];
let total = 1;
const moment: Moment = { from: 'abertura', to: 'abertura', t: 0, hours: FIRST_HOUR, scroll: 0 };

/**
 * Reads where each `data-beat` block sits on the page. The camera holds its
 * pose while a block crosses the middle of the screen and travels in between.
 */
const measure = () => {
  const view = window.innerHeight;
  total = Math.max(1, document.documentElement.scrollHeight - view);
  stops = [...document.querySelectorAll<HTMLElement>('[data-beat]')].map((element) => {
    const box = element.getBoundingClientRect();
    const middle = box.top + window.scrollY + box.height / 2 - view / 2;
    const hold = Number(element.dataset.hold ?? 0.16) * box.height;
    return { id: element.dataset.beat!, top: middle - hold, bottom: middle + hold, middle };
  });
};

export const watchTimeline = () => {
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(document.body);
  window.addEventListener('resize', measure);
  return () => {
    observer.disconnect();
    window.removeEventListener('resize', measure);
  };
};

const reduced = prefersReducedMotion();

export const readMoment = (): Moment => {
  const y = window.scrollY;
  moment.scroll = Math.min(1, Math.max(0, y / total));
  moment.hours = FIRST_HOUR + (LAST_HOUR - FIRST_HOUR) * moment.scroll;
  if (!stops.length) return moment;
  if (reduced) {
    const near = stops.reduce((a, b) => (Math.abs(b.middle - y) < Math.abs(a.middle - y) ? b : a));
    moment.from = moment.to = near.id;
    moment.t = 0;
    moment.hours = FIRST_HOUR + (LAST_HOUR - FIRST_HOUR) * Math.min(1, Math.max(0, near.middle / total));
    return moment;
  }
  let i = stops.findIndex((stop) => y < stop.bottom);
  if (i === -1) i = stops.length - 1;
  const next = stops[i];
  const previous = stops[Math.max(0, i - 1)];
  moment.from = previous.id;
  moment.to = next.id;
  moment.t =
    y >= next.top || previous === next ? 1 : Math.max(0, (y - previous.bottom) / Math.max(1, next.top - previous.bottom));
  return moment;
};

export const formatHour = (hours: number) => {
  const minutes = Math.floor(hours * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}h${String(minutes % 60).padStart(2, '0')}`;
};
