import type { ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { useProjectView } from '../../lib/analytics';
import AuralisDemo from '../demos/AuralisDemo';
import CardinaDemo from '../demos/CardinaDemo';
import SomnibusDemo from '../demos/SomnibusDemo';
import ProjectLink from './ProjectLink';

interface ShowcaseProps {
  project: {
    title: string;
    tagline: string;
    description: string;
    stack: string[];
  };
  links: ReactNode;
  demo: ReactNode;
  className: string;
  stacked?: boolean;
}

const Showcase = ({
  project,
  links,
  demo,
  className,
  stacked = false,
}: ShowcaseProps) => (
  <article
    ref={useProjectView(project.title)}
    className={`gutter py-16 sm:py-24 ${className}`}
  >
    <div
      className={`mx-auto grid max-w-[88rem] gap-x-16 gap-y-10 ${
        stacked ? '' : 'lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]'
      }`}
    >
      <div
        className={
          stacked
            ? 'grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]'
            : 'flex flex-col gap-6 lg:justify-between lg:py-1'
        }
      >
        <div>
          <h3 className="display text-[clamp(2.75rem,6.4vw,6rem)]">
            {project.title}
          </h3>
          <p className="mt-4 text-2xl leading-tight font-medium sm:text-3xl">
            {project.tagline}
          </p>
        </div>
        <div>
          <p className="max-w-[60ch]">{project.description}</p>
          <p className="mt-4 text-[0.9375rem] font-semibold">
            {project.stack.join(', ')}
          </p>
          <div className="mt-3 flex flex-wrap gap-x-6">{links}</div>
        </div>
      </div>
      <div className="min-w-0 self-center">{demo}</div>
    </div>
  </article>
);

// Same order as `projects.more` in the translation files. `name` is what PostHog
// receives, whatever the language. Caudy has no source link: the repository is
// private and would 404 for visitors.
const MORE_LINKS: {
  name: string;
  type: 'github' | 'website';
  href: string;
}[] = [
  {
    name: 'Treasurely',
    type: 'github',
    href: 'https://github.com/maxencepzt/treasurely-front',
  },
  { name: 'Caudy', type: 'website', href: 'https://www.caudy.fr' },
  {
    name: 'Labyrinthes',
    type: 'github',
    href: 'https://github.com/maxencepzt/S2-SAE-Labyrinthe',
  },
  {
    name: 'Puissance 4',
    type: 'github',
    href: 'https://github.com/maxencepzt/S1-SAE-ConnectFour',
  },
];

interface MoreProjectProps {
  project: { title: string; stack: string; description: string; note?: string };
  link: (typeof MORE_LINKS)[number];
}

const MoreProject = ({ project, link }: MoreProjectProps) => {
  const t = useI18n().t.projects;

  return (
    <li
      ref={useProjectView(link.name)}
      className="grid gap-x-10 gap-y-3 border-t-2 border-ink py-7 transition-colors hover:bg-signal lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_9rem] lg:px-4"
    >
      <div>
        <h4 className="display text-3xl sm:text-4xl">{project.title}</h4>
        <p className="mt-2 text-[0.9375rem] font-semibold">{project.stack}</p>
      </div>
      <div className="max-w-[60ch]">
        <p>{project.description}</p>
        {project.note && <p className="mt-2 font-semibold">{project.note}</p>}
      </div>
      <div className="lg:justify-self-end">
        <ProjectLink project={link.name} type={link.type} href={link.href}>
          {link.type === 'github' ? t.source : t.visit}
        </ProjectLink>
      </div>
    </li>
  );
};

const Projects = () => {
  const { t } = useI18n();
  const { cardina, auralis, somnibus, more, more_title } = t.projects;

  return (
    <section id="projects">
      <div className="gutter bg-ink py-16 text-paper sm:py-24">
        <div className="mx-auto flex max-w-[88rem] flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="display text-[clamp(3.25rem,11vw,10rem)]">
            {t.projects.title}
          </h2>
          <p className="max-w-[26rem] text-xl leading-snug font-medium">
            {t.projects.intro}
          </p>
        </div>
      </div>

      <Showcase
        project={cardina}
        className="bg-cardina text-paper"
        demo={<CardinaDemo />}
        links={
          <ProjectLink
            project={cardina.title}
            type="website"
            href="https://cardina.maxencepzt.fr"
          >
            {t.projects.visit}
          </ProjectLink>
        }
      />
      <Showcase
        project={auralis}
        className="bg-night text-paper"
        demo={<AuralisDemo />}
        links={
          <ProjectLink
            project={auralis.title}
            type="github"
            href="https://github.com/maxencepzt/auralis"
          >
            {t.projects.source}
          </ProjectLink>
        }
      />
      <Showcase
        project={somnibus}
        stacked
        className="bg-metro"
        demo={<SomnibusDemo />}
        links={
          <ProjectLink
            project={somnibus.title}
            type="github"
            href="https://github.com/maxencepzt/somnibus"
          >
            {t.projects.source}
          </ProjectLink>
        }
      />

      <div className="gutter py-16 sm:py-24">
        <div className="mx-auto max-w-[88rem]">
          <h3 className="display text-4xl sm:text-5xl">{more_title}</h3>
          <ul className="mt-8 border-b-2 border-ink sm:mt-12">
            {more.map((project, i) => (
              <MoreProject
                key={project.title}
                project={project}
                link={MORE_LINKS[i]}
              />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

export default Projects;
