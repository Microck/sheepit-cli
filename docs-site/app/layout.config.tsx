import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';

/*
 * Two logo files, swapped by the theme class rather than by prefers-color-scheme:
 * the site sets `.dark` on <html> and the nav toggle flips it, so a media query
 * would show the wrong wordmark after a manual switch.
 */
export const baseOptions: BaseLayoutProps = {
  nav: {
    title: (
      <span className="inline-flex items-center gap-2 font-semibold">
        <img
          src="/sheepit-cli-logo-light.svg"
          alt="sheepit-cli"
          width={1537}
          height={326}
          className="h-8 w-auto dark:hidden"
        />
        <img
          src="/sheepit-cli-logo-dark.svg"
          alt=""
          aria-hidden="true"
          width={1537}
          height={326}
          className="hidden h-8 w-auto dark:block"
        />
      </span>
    ),
  },
  githubUrl: 'https://github.com/Microck/sheepit-cli',
};
