import { useState } from 'react';
import posthog from 'posthog-js';
import { useI18n } from '../../i18n';
import { audioContext } from '../../lib/audio';
import ElasticWord from '../lettering/ElasticWord';

const Hero = () => {
  const { t } = useI18n();
  const [sound, setSound] = useState(false);

  const toggleSound = () => {
    // Touch browsers only unlock audio on a click, not on the letters' own
    // pointerdown, so the context has to start here.
    if (!sound) audioContext();
    posthog.capture('letters_sound_toggled', { state: !sound });
    setSound(!sound);
  };

  return (
    <section
      id="hero"
      className="gutter flex h-svh min-h-[36rem] flex-col gap-6 bg-signal pt-5 pb-24 sm:pb-8"
    >
      <h1 className="relative z-40 flex h-12 w-fit items-center text-lg font-semibold">
        <span className="sr-only">Maxence Poizat, </span>
        {t.hero.role}
      </h1>

      <ElasticWord
        rows={['MAXENCE', 'POIZAT']}
        sound={sound}
        onPluck={(letter) =>
          posthog.capture('letter_plucked', { word: 'name', letter })
        }
        className="min-h-0 w-full flex-1 cursor-pointer"
      />

      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <p className="max-w-[46rem] text-lg leading-snug font-medium sm:text-xl">
          {t.hero.intro}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href="#projects"
            onClick={() =>
              posthog.capture('hero_cta_clicked', { target: 'projects' })
            }
            className="flex h-12 items-center rounded-md bg-ink px-4 font-semibold sm:px-5 text-paper transition-colors hover:bg-paper hover:text-ink"
          >
            {t.hero.cta_projects}
          </a>
          <a
            href="#contact"
            onClick={() =>
              posthog.capture('hero_cta_clicked', { target: 'contact' })
            }
            className="flex h-12 items-center rounded-md px-1 font-semibold underline sm:px-4 decoration-2 underline-offset-4 hover:decoration-4"
          >
            {t.hero.cta_contact}
          </a>
          <button
            type="button"
            aria-pressed={sound}
            aria-label={sound ? t.hero.sound_on : t.hero.sound_off}
            title={sound ? t.hero.sound_on : t.hero.sound_off}
            onClick={toggleSound}
            className="flex size-12 items-center justify-center rounded-md border-2 border-ink transition-colors hover:bg-ink hover:text-paper aria-pressed:bg-ink aria-pressed:text-paper"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
              {sound ? (
                <path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />
              ) : (
                <path d="m16 9.5 5 5m0-5-5 5" />
              )}
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
};

export default Hero;
