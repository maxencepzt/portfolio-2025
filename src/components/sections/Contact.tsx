import { useState } from 'react';
import posthog from 'posthog-js';
import { useI18n } from '../../i18n';
import ElasticWord from '../lettering/ElasticWord';

const EMAIL = 'maxence.poizat@gmail.com';

const LINKS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/maxencepoizat/' },
  { label: 'GitHub', href: 'https://github.com/maxencepzt' },
];

const Contact = () => {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(EMAIL);
    posthog.capture('contact_email_copied');
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <section
      id="contact"
      className="gutter flex min-h-svh flex-col gap-10 bg-signal pt-16 pb-28 sm:pt-24 sm:pb-10"
    >
      <h2 className="sr-only">{t.contact.title}</h2>
      <ElasticWord
        rows={['CONTACT']}
        onPluck={(letter) =>
          posthog.capture('letter_plucked', { word: 'contact', letter })
        }
        className="h-[clamp(9rem,34vw,30rem)] w-full"
      />

      <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <p className="max-w-[30rem] text-xl leading-snug font-medium">
          {t.contact.lead}
        </p>
        <div>
          <a
            href={`mailto:${EMAIL}`}
            onClick={() => posthog.capture('contact_email_clicked')}
            className="display text-[5vw] sm:text-[clamp(1.5rem,2.9vw,2.75rem)] underline decoration-[0.08em] underline-offset-[0.18em] hover:decoration-[0.16em]"
          >
            {EMAIL}
          </a>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 font-semibold">
            <button
              type="button"
              onClick={copy}
              className="h-12 rounded-md bg-ink px-5 text-paper transition-colors hover:bg-paper hover:text-ink"
            >
              <span aria-live="polite">
                {copied ? t.contact.copied : t.contact.copy}
              </span>
            </button>
            {LINKS.map(({ label, href }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  posthog.capture('contact_link_clicked', { platform: label })
                }
                className="flex min-h-11 items-center underline decoration-2 underline-offset-4 hover:decoration-4"
              >
                {label}
              </a>
            ))}
          </div>
        </div>
      </div>

      <footer className="mt-auto flex pt-6 flex-wrap justify-between gap-2 text-[0.9375rem] font-medium">
        <p>© {new Date().getFullYear()} Maxence Poizat</p>
        <p>{t.contact.location}</p>
      </footer>
    </section>
  );
};

export default Contact;
