import type { ReactNode } from 'react';
import posthog from 'posthog-js';

interface ProjectLinkProps {
  project: string;
  type: 'github' | 'website';
  href: string;
  children: ReactNode;
}

const ProjectLink = ({ project, type, href, children }: ProjectLinkProps) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    onClick={() => posthog.capture('project_link_clicked', { project, type })}
    className="group/link inline-flex min-h-11 items-center gap-2 font-semibold underline decoration-2 underline-offset-4 hover:decoration-4"
  >
    {children}
    <span className="sr-only">{project}</span>
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-4 transition-transform group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M3 13 13 3M5 3h8v8" />
    </svg>
  </a>
);

export default ProjectLink;
