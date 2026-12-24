import { useI18n } from '../../i18n';

const About = () => {
  const { t } = useI18n();

  return (
    <section id="about" className="gutter bg-mist py-16 sm:py-24">
      <div className="mx-auto grid max-w-[88rem] gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div>
          <h2 className="display text-4xl sm:text-5xl">
            {t.about.tools_title}
          </h2>
          <dl className="mt-8 flex flex-col gap-7">
            {t.about.tools.map((group) => (
              <div key={group.label}>
                <dt className="font-semibold">{group.label}</dt>
                <dd className="mt-1 text-2xl leading-snug font-medium sm:text-3xl">
                  {group.items}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-col gap-10">
          <div>
            <h3 className="text-2xl font-semibold">{t.about.home_title}</h3>
            <p className="mt-3 max-w-[60ch]">{t.about.home}</p>
          </div>
          <div>
            <h3 className="text-2xl font-semibold">{t.about.off_title}</h3>
            <p className="mt-3 max-w-[60ch]">{t.about.off}</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;
