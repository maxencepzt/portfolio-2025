import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import posthog from 'posthog-js';
import { useI18n } from '../../i18n';
import {
  CARDINALITIES,
  derive,
  type Cardinality,
  type Entity,
} from './merise.ts';

const ENTITIES: { name: Entity; fields: [string, string] }[] = [
  { name: 'ARTISTE', fields: ['id_artiste', 'nom'] },
  { name: 'MORCEAU', fields: ['id_morceau', 'titre'] },
];

const INITIAL: Record<Entity, Cardinality> = { ARTISTE: '0,n', MORCEAU: '1,n' };

const KEYWORDS =
  /(CREATE TABLE|PRIMARY KEY|FOREIGN KEY|REFERENCES|NOT NULL|UNIQUE)/;

// Positions are percentages along the diagram's main axis (u) and across it
// (v). The main axis is vertical on a narrow panel and horizontal on a wide
// one, so CSS alone switches layout and the prerendered HTML is always right.
type Point = { u: number; v: number };

const PLACED =
  'absolute top-(--u) left-(--v) -translate-1/2 @xl:top-(--v) @xl:left-(--u)';

const place = ({ u, v }: Point) =>
  ({ '--u': `${u}%`, '--v': `${v}%` }) as CSSProperties;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max));

const MARGIN = 8;
// Keeps a bit of link visible on both sides of the 44px button.
const LINK_GAP = 52;

export default function CardinaDemo() {
  const t = useI18n().t.demos.cardina;
  const [cards, setCards] = useState(INITIAL);
  const [points, setPoints] = useState<Record<Entity, Point>>({
    ARTISTE: { u: 15, v: 50 },
    MORCEAU: { u: 85, v: 50 },
  });
  const diagram = useRef<HTMLDivElement>(null);
  const association = useRef<HTMLDivElement>(null);
  const grab = useRef({ x: 0, y: 0 });
  const moved = useRef(false);

  const { rule, owner, target, nullable, statements } = derive(cards);
  const names: Record<string, string> = { owner, target: target ?? '' };
  const ruleText = t[rule].replace(/\{(\w+)\}/g, (_, key) => names[key]);

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    moved.current = false;
    const box = event.currentTarget.getBoundingClientRect();
    grab.current = {
      x: event.clientX - (box.left + box.width / 2),
      y: event.clientY - (box.top + box.height / 2),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const drag = (event: PointerEvent<HTMLDivElement>, name: Entity) => {
    const element = event.currentTarget;
    if (!element.hasPointerCapture(event.pointerId)) return;
    if (!diagram.current || !association.current) return;

    const area = diagram.current.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    const oval = association.current.getBoundingClientRect();
    const wide =
      getComputedStyle(diagram.current).getPropertyValue('--wide') === '1';
    const x = event.clientX - grab.current.x - area.left;
    const y = event.clientY - grab.current.y - area.top;

    const [main, cross] = wide ? [x, y] : [y, x];
    const [length, breadth] = wide
      ? [area.width, area.height]
      : [area.height, area.width];
    const [halfMain, halfCross] = wide
      ? [box.width / 2, box.height / 2]
      : [box.height / 2, box.width / 2];
    const halfOval = (wide ? oval.width : oval.height) / 2;

    // Each entity keeps to its side, with room left for the button on its link.
    const near = halfMain + MARGIN;
    const far = Math.max(near, length / 2 - halfOval - LINK_GAP - halfMain);
    const u =
      name === 'ARTISTE'
        ? clamp(main, near, far)
        : clamp(main, length - far, length - near);
    const v = clamp(cross, halfCross + MARGIN, breadth - halfCross - MARGIN);

    moved.current = true;
    setPoints((current) => ({
      ...current,
      [name]: { u: (u / length) * 100, v: (v / breadth) * 100 },
    }));
  };

  const endDrag = (entity: Entity) => {
    if (!moved.current) return;
    posthog.capture('demo_interacted', {
      project: 'Cardina',
      action: 'entity_moved',
      entity,
    });
  };

  const cycle = (entity: Entity) => {
    const next = CARDINALITIES.indexOf(cards[entity]) + 1;
    const cardinality = CARDINALITIES[next % CARDINALITIES.length];
    setCards({ ...cards, [entity]: cardinality });
    posthog.capture('demo_interacted', {
      project: 'Cardina',
      action: 'cardinality_changed',
      entity,
      cardinality,
    });
  };

  return (
    <figure
      aria-label={t.label}
      className="bg-paper text-ink @container w-full min-w-0 overflow-hidden rounded-md"
    >
      <p className="text-muted px-4 pt-4 text-[15px] leading-snug @xl:px-6">
        {t.hint}
      </p>

      <div
        ref={diagram}
        className="relative h-[380px] [--wide:0] @xl:h-[230px] @xl:[--wide:1]"
      >
        <svg
          aria-hidden="true"
          className="stroke-ink absolute inset-0 size-full"
          strokeWidth="1.5"
        >
          {ENTITIES.map(({ name }) => {
            const { u, v } = points[name];
            return (
              <g key={name}>
                <line
                  className="@xl:hidden"
                  x1={`${v}%`}
                  y1={`${u}%`}
                  x2="50%"
                  y2="50%"
                />
                <line
                  className="hidden @xl:inline"
                  x1={`${u}%`}
                  y1={`${v}%`}
                  x2="50%"
                  y2="50%"
                />
              </g>
            );
          })}
        </svg>

        <div
          ref={association}
          className={`${PLACED} border-ink bg-paper flex h-[76px] w-[124px] flex-col items-center justify-center rounded-full border-[1.5px]`}
          style={place({ u: 50, v: 50 })}
        >
          <span className="text-[15px] leading-5 font-semibold">COMPOSER</span>
          <span className="text-sm leading-5">annee</span>
        </div>

        {ENTITIES.map(({ name, fields: [key, label] }) => (
          <div
            key={name}
            className={`${PLACED} border-ink bg-paper hover:border-cardina active:border-cardina w-[130px] cursor-grab touch-none rounded-sm border-[1.5px] transition-colors select-none active:cursor-grabbing`}
            style={place(points[name])}
            onPointerDown={startDrag}
            onPointerMove={(event) => drag(event, name)}
            onLostPointerCapture={() => endDrag(name)}
          >
            <div className="border-b-[1.5px] border-inherit py-1.5 text-center text-[15px] leading-5 font-semibold">
              {name}
            </div>
            <div className="px-3 py-1.5 text-sm leading-5">
              <div className="underline underline-offset-3">{key}</div>
              <div>{label}</div>
            </div>
          </div>
        ))}

        {ENTITIES.map(({ name }) => (
          <button
            key={name}
            type="button"
            aria-label={t.cardinality
              .replace('{entity}', name)
              .replace('{value}', cards[name])}
            className={`${PLACED} group grid size-11 place-items-center rounded-md`}
            style={place({
              u: (points[name].u + 50) / 2,
              v: (points[name].v + 50) / 2,
            })}
            onClick={() => cycle(name)}
          >
            <span className="border-cardina bg-paper text-cardina group-hover:bg-cardina group-hover:text-paper grid h-8 w-11 place-items-center rounded-sm border-[1.5px] text-[15px] font-semibold tabular-nums transition-colors">
              {cards[name]}
            </span>
          </button>
        ))}
      </div>

      <p
        aria-live="polite"
        className="min-h-[6.25rem] px-4 pb-4 text-[15px] leading-snug @xl:min-h-[4rem] @xl:px-6"
      >
        {nullable ? `${ruleText} ${t.nullable}` : ruleText}
      </p>

      {/* min-h: the tallest case, 16 lines, 2 gaps and the padding. */}
      <pre
        tabIndex={0}
        role="region"
        aria-label="SQL"
        className="border-ink/15 min-h-[23.75rem] overflow-x-auto border-t py-4 font-mono text-[13px] leading-5 -outline-offset-3"
      >
        <code className="flex w-max min-w-full flex-col gap-3">
          {statements.map((statement) => {
            const lines = statement.split('\n');
            return (
              <span key={lines[0]} className="block">
                {lines.map((line) => (
                  // Keyed by content: a changed line is a new element, so its
                  // starting style plays. A comma alone is not a change.
                  <span
                    key={line.replace(/,$/, '')}
                    className={`block px-4 transition-colors duration-[1600ms] @xl:px-6 ${cards === INITIAL ? '' : 'starting:bg-cardina/20'}`}
                  >
                    {line.split(KEYWORDS).map((part, index) =>
                      index % 2 ? (
                        <span
                          key={index}
                          className="text-cardina font-semibold"
                        >
                          {part}
                        </span>
                      ) : (
                        part
                      )
                    )}
                  </span>
                ))}
              </span>
            );
          })}
        </code>
      </pre>
    </figure>
  );
}
