import type { CSSProperties } from 'react';
import { useI18n } from '../../i18n';

const START = 2023.5;
const END = 2029.75;
const YEARS = [2024, 2025, 2026, 2027, 2028, 2029];

// Decimal years, same order as `path.items` in the translation files. No end
// means the job goes on: its bar runs off the screen.
const SPANS: { from: number; to?: number }[] = [
  { from: 2026.75 },
  { from: 2026.67, to: 2029.67 },
  { from: 2026, to: 2026.33 },
  { from: 2025.25, to: 2025.5 },
  { from: 2023.67, to: 2026.5 },
];

const at = (year: number) => `${((year - START) / (END - START)) * 100}%`;

const Path = () => {
  const { t } = useI18n();
  const now = new Date();
  const today = Math.min(now.getFullYear() + now.getMonth() / 12, END);

  return (
    <section
      id="experience"
      className="gutter overflow-x-clip bg-ink py-16 text-paper sm:py-24"
    >
      <div className="mx-auto max-w-[88rem]">
        <h2 className="display text-[clamp(3.25rem,11vw,10rem)]">
          {t.path.title}
        </h2>

        <div className="mt-10 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-16">
          <div
            aria-hidden="true"
            className="relative col-start-2 hidden h-8 text-[0.9375rem] font-semibold tabular-nums lg:block"
          >
            {YEARS.map((year) => (
              <span
                key={year}
                className="absolute -translate-x-1/2"
                style={{ left: at(year) }}
              >
                {year}
              </span>
            ))}
          </div>
        </div>

        <ol className="border-b border-paper/25">
          {t.path.items.map((item, i) => {
            const { from, to = Infinity } = SPANS[i];
            const done = Math.min(to, today);
            return (
              <li
                key={item.place}
                className="grid gap-x-16 gap-y-4 border-t border-paper/25 py-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
              >
                <div>
                  <h3 className="text-2xl leading-tight font-semibold">
                    {item.place}
                  </h3>
                  <p className="mt-1 text-lg font-medium">{item.title}</p>
                  <p className="mt-2 text-paper/75">{item.desc}</p>
                </div>
                <div className="flex flex-col justify-center gap-2">
                  <div aria-hidden="true" className="relative h-8 lg:h-12">
                    {YEARS.map((year) => (
                      <span
                        key={year}
                        className="absolute inset-y-0 w-px bg-paper/20"
                        style={{ left: at(year) }}
                      />
                    ))}
                    {to > today && (
                      <span
                        className="absolute inset-y-2 border-2 border-signal"
                        style={{
                          left: at(today),
                          right:
                            to === Infinity
                              ? '-100vw'
                              : `calc(100% - ${at(to)})`,
                        }}
                      />
                    )}
                    <span
                      className="absolute inset-y-2 origin-left bg-signal"
                      style={{
                        left: at(from),
                        width: `max(0.5rem, calc(${at(done)} - ${at(from)}))`,
                      }}
                    />
                  </div>
                  <p
                    className="font-semibold tabular-nums lg:pl-(--from)"
                    style={{ '--from': at(from) } as CSSProperties}
                  >
                    {item.period}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
};

export default Path;
