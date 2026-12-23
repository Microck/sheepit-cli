#!/usr/bin/env node
// Tries the finished program on the system it was built for: files, the lock, the background
// worker, and closing and reopening an app. `blood test` covers the rest, but not on Windows.
//
// A stand-in takes the place of Java and answers like the farm's client, so nothing is rendered
// and no account is needed. The client itself is still downloaded.
//
// Usage: node scripts/test-program.mjs PROGRAM
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const program = path.resolve(process.argv[2]);
const windows = process.platform === 'win32';
const mac = process.platform === 'darwin';
const home = mkdtempSync(path.join(os.tmpdir(), 'sheepit-test-'));
const own = (...parts) => path.join(home, '.sheepit', ...parts);
const env = { ...process.env, HOME: home, USERPROFILE: home, DISPLAY: process.env.DISPLAY ?? ':0', XDG_CONFIG_HOME: path.join(home, '.config'), APPDATA: path.join(home, 'AppData') };

function sheepit(...words) {
  const { status, stdout, stderr } = spawnSync(program, words, { env, encoding: 'utf8', timeout: 180_000 });
  const said = (stdout + stderr).trim();
  console.log(`> sheepit ${words.join(' ')}\n${said}\n[${status}]`);
  return { status, said };
}

async function until(what, holds) {
  for (let tries = 0; tries < 60; tries += 1) {
    if (holds()) return console.log(`ok: ${what}`);
    await sleep(500);
  }
  throw new Error(`never happened: ${what}\n${existsSync(own('earn.json')) ? readFileSync(own('earn.json'), 'utf8') : ''}`);
}

const { version } = JSON.parse(readFileSync('npm/package.json', 'utf8'));
assert.equal(sheepit('--version').said, version);
assert.equal(sheepit('earn', 'night', '25:00', '08:00').status, 2);
assert.match(sheepit('status').said, /not logged in/);

// The website login, up to where an account would be needed. An older Galleton makes sheepit
// download the real one.
const galletonFolder = path.join(mac ? path.join(home, 'Library/Application Support') : windows ? env.APPDATA : env.XDG_CONFIG_HOME, 'galleton');
const galleton = path.join(galletonFolder, 'bin', windows ? 'galleton.exe' : 'galleton');
assert.ok(!existsSync(galletonFolder), 'only a login needs Galleton');
mkdirSync(path.dirname(galleton), { recursive: true, mode: 0o700 });
if (windows) {
  writeFileSync(path.join(home, 'old.c'), 'int main(void) { return 3; }\n');
  execFileSync('clang', [path.join(home, 'old.c'), '-o', galleton], { stdio: 'inherit' });
} else writeFileSync(galleton, '#!/bin/sh\nexit 3\n', { mode: 0o700 });
assert.match(sheepit('status').said, /not logged in/);
const askGalleton = (words, input = '') => execFileSync(galleton, words, { env, input, encoding: 'utf8' });
assert.match(askGalleton(['providers']), /"sheepit"/);
assert.deepEqual(readdirSync(own()), [], 'the download was left behind');
// Paused, so that this made-up login is not sent to the website.
askGalleton(['pause', '--seconds', '3600', 'sheepit']);
askGalleton(['connect', 'sheepit'], JSON.stringify({ provider: 'sheepit', cookie_origin: 'https://api.sheepit-renderfarm.com', set_cookies: ['REMEMBERME=made-up; Path=/; Max-Age=604800; Secure; HttpOnly'] }));
assert.equal(sheepit('_login').said, 'REMEMBERME=made-up');
askGalleton(['shutdown']);
assert.equal(sheepit('earn', 'status').said, 'Not earning.');

if (process.platform === 'linux' && process.arch === 'arm64') {
  assert.match(sheepit('earn', 'start').said, /does not run on ARM Linux/);
  process.exit();
}

writeFileSync(path.join(home, 'key'), 'test\\key\n');
assert.equal(sheepit('login', 'someone', '--key-file', path.join(home, 'key')).status, 0);
assert.equal(readFileSync(own('client.conf'), 'utf8'), 'login=someone\npassword=test\\\\key\n');

// The stand-in for Java. It lists one graphics card, says what the client says, and obeys the
// client's `stop` and `quit`.
const java = own('java', mac ? 'Contents/Home/bin/java' : windows ? 'bin/java.exe' : 'bin/java');
mkdirSync(path.dirname(java), { recursive: true });
if (windows) {
  writeFileSync(path.join(home, 'java.c'), `
    #include <stdio.h>
    #include <string.h>
    int main(int count, char **words) {
      if (!strcmp(words[count - 1], "--show-gpu")) { puts("GPU_ID    : OPTIX_0"); return 0; }
      for (int i = 0; i < count; i++) printf("%s ", words[i]);
      puts("\\nFrames rendered: 3 Points earned: 1200"); fflush(stdout);
      char line[100];
      while (fgets(line, sizeof line, stdin)) { printf("told to %s", line); fflush(stdout); if (line[0] == 's' || line[0] == 'q') return 0; }
      return 1;
    }`);
  execFileSync('clang', ['-D_CRT_SECURE_NO_WARNINGS', path.join(home, 'java.c'), '-o', java], { stdio: 'inherit' });
} else {
  writeFileSync(java, `#!/bin/sh
case "$*" in *--show-gpu) echo "GPU_ID    : OPTIX_0"; exit;; esac
echo "$@"; echo "Frames rendered: 3 Points earned: 1200"
while read -r line; do echo "told to $line"; case $line in stop|quit) exit;; esac; done
exit 1
`);
  chmodSync(java, 0o755);
}

// It says so before it waits for the farm.
if (process.platform === 'linux') {
  const { stderr } = spawnSync(program, ['download', '1'], { env: { ...env, PATH: home }, encoding: 'utf8' });
  assert.match(stderr, /needs unzip/);
}

// An app to close and reopen.
let app, appIsOpen;
if (windows) {
  app = 'notepad';
  spawn('notepad.exe', { detached: true, stdio: 'ignore' }).unref();
  appIsOpen = () => execFileSync('tasklist', ['/FI', 'IMAGENAME eq notepad.exe'], { encoding: 'utf8' }).toLowerCase().includes('notepad.exe');
} else if (mac) {
  app = 'Calculator';
  execFileSync('open', ['-g', '-a', app]);
  appIsOpen = () => spawnSync('pgrep', ['-x', app]).status === 0;
} else {
  app = 'heavyapp';
  writeFileSync(path.join(home, 'app.c'), '#include <unistd.h>\nint main(void) { for (;;) sleep(1); }\n');
  // Not in /tmp, where sheepit takes a program for an AppImage that will be gone.
  execFileSync('clang', [path.join(home, 'app.c'), '-o', path.join(os.homedir(), app)], { stdio: 'inherit' });
  spawn(path.join(os.homedir(), app), { detached: true, stdio: 'ignore' }).unref();
  appIsOpen = () => spawnSync('pgrep', ['-x', app]).status === 0;
}
await until(`${app} is open`, appIsOpen);
await sleep(3000); // until it has a window

const at = (minutes) => {
  const time = new Date(Date.now() + minutes * 60_000);
  return [time.getHours(), time.getMinutes()].map((part) => String(part).padStart(2, '0')).join(':');
};
const log = () => (existsSync(own('earn.log')) ? readFileSync(own('earn.log'), 'utf8') : '');

assert.equal(sheepit('earn', 'night', at(-2), at(30), '--apps', app, '--memory', '4G').status, 0);
await until('the client runs', () => log().includes('Frames rendered'));
assert.match(log(), /-memory 4G -compute-method GPU -gpu OPTIX_0/);
await until(`${app} is closed`, () => !appIsOpen());
assert.match(sheepit('earn', 'status').said, /^Earning\.\r?\nUntil .*\r?\n3 frames rendered, 1,200 points/);
assert.match(sheepit('earn', 'start').said, /already earning/);
assert.equal(sheepit('earn', 'stop').said, 'Stopped.');
assert.match(log(), /told to stop/);
await until(`${app} is open again`, appIsOpen);
assert.match(sheepit('earn', 'status').said, /^Not earning\. Last session:/);

// A stop that comes before the night has begun, with the client never started.
assert.equal(sheepit('earn', 'night', at(120), at(180), '--apps', '').status, 0);
assert.match(sheepit('earn', 'status').said, /^Waiting for the start time\./);
assert.equal(sheepit('earn', 'stop', '--now').said, 'Stopped.');
assert.equal(log(), '');

if (windows) execFileSync('taskkill', ['/IM', 'notepad.exe']);
else spawnSync('pkill', ['-x', app]);
console.log('all passed');
