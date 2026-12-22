#!/usr/bin/env node
// Copies the logos the site serves from .github/assets, so the site and the
// README always show the same art.
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('public', { recursive: true });
for (const name of ['logo-light', 'logo-dark']) {
  copyFileSync(`../.github/assets/sheepit-cli-${name}.svg`, `public/sheepit-cli-${name}.svg`);
}
