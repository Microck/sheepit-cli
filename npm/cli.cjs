#!/usr/bin/env node
'use strict';

// The binary ships in a package per platform, so this wrapper only finds it and hands over.
// Nothing is downloaded at install time, which is why a plain `npm i -g` works even where
// npm does not run install scripts.

const { spawn } = require('node:child_process');

const packageName = `@microck/sheepit-cli-${process.platform}-${process.arch}`;
const { optionalDependencies } = require('./package.json');

function stop(reason) {
  console.error(`sheepit: ${reason}`);
  process.exit(1);
}

if (!(packageName in optionalDependencies)) {
  stop(`there is no build for ${process.platform} on ${process.arch}`);
}

let program;
try {
  program = require.resolve(`${packageName}/${process.platform === 'win32' ? 'sheepit.exe' : 'sheepit'}`);
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error;
  stop(`${packageName} is missing, probably because optional dependencies were skipped. Install again without --omit=optional.`);
}

const child = spawn(program, process.argv.slice(2), { stdio: 'inherit' });
// A Ctrl+C in the terminal reaches the program by itself. This only keeps the wrapper alive
// until the program has ended.
process.on('SIGINT', () => {});
for (const signal of ['SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal));
child.once('error', (error) => stop(`could not start ${program}: ${error.message}`));
child.once('close', (code, signal) => process.exit(signal ? 130 : code));
