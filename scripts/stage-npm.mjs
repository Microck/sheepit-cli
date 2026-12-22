#!/usr/bin/env node
// Lays out the npm packages: one per platform with only the program, and the main one that
// finds it. No package has an install script.
//
// Usage: node scripts/stage-npm.mjs BINARIES OUT
// BINARIES holds one folder per platform, such as linux-x64/sheepit.
import { chmod, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const [binaries, out] = process.argv.slice(2);
const main = JSON.parse(await readFile('npm/package.json', 'utf8'));

for (const [name, version] of Object.entries(main.optionalDependencies)) {
  if (version !== main.version) throw new Error(`${name} is at ${version}, the main package at ${main.version}`);
  const platform = name.replace('@microck/sheepit-cli-', '');
  const [os, cpu] = platform.split('-');
  const program = os === 'win32' ? 'sheepit.exe' : 'sheepit';
  const folder = path.join(out, platform);
  await mkdir(folder, { recursive: true });
  await copyFile(path.join(binaries, platform, program), path.join(folder, program));
  await chmod(path.join(folder, program), 0o755); // artifacts of GitHub Actions lose it
  await copyFile('LICENSE', path.join(folder, 'LICENSE'));
  const { license, author, repository, homepage, bugs } = main;
  await writeFile(path.join(folder, 'package.json'), JSON.stringify({
    name, version, description: `The sheepit program for ${os} ${cpu}. Installed by sheepit-cli.`,
    license, author, repository, homepage, bugs, os: [os], cpu: [cpu], files: [program],
  }, null, 2));
}

const folder = path.join(out, 'main');
await mkdir(folder, { recursive: true });
await copyFile('npm/package.json', path.join(folder, 'package.json'));
await copyFile('npm/cli.cjs', path.join(folder, 'cli.cjs'));
for (const file of ['README.md', 'LICENSE', ...main.files.filter((file) => file !== 'cli.cjs')]) {
  await copyFile(file, path.join(folder, file));
}
