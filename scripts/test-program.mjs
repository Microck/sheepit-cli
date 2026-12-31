#!/usr/bin/env node
// Tries the finished program on the system it was built for: files, the lock, the background
// worker, and closing and reopening an app. `blood test` covers the rest, but not on Windows.
//
// A stand-in takes the place of Java and answers like the farm's client, so nothing is rendered
// and no account is needed. Another takes the place of curl-impersonate, which sheepit keeps at
// its own path in ~/.sheepit/curl and runs for every website request; it answers like the
// website, and passes everything else to the system's curl.
//
// Usage: node scripts/test-program.mjs PROGRAM
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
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

// The stand-in for curl-impersonate, which sheepit keeps at this fixed path and runs for every
// website request. It answers like the website, so nothing reaches the real one; requests for
// anyone else, such as the Galleton download, go to the system's curl.
const fakeCurl = own('curl', windows ? 'curl-impersonate.exe' : 'curl-impersonate');
mkdirSync(path.dirname(fakeCurl), { recursive: true });
if (windows) {
  // Windows only starts a real .exe from the fixed path, and its exec replaces nothing: this
  // reads the config itself, parks it in a file and runs node on the script through _spawnvp.
  const script = `${fakeCurl}.js`;
  const cPath = fakeCurl.replaceAll('\\', '\\\\');
  const jsPath = script.replaceAll('\\', '\\\\');
  writeFileSync(path.join(home, 'fake-curl.c'), `
    #include <process.h>
    #include <stdio.h>
    #include <stdlib.h>
    int main(int count, char **words) {
      char *script = "${jsPath}";
      char temp[1200];
      sprintf(temp, "%s.%lu.in", script, (unsigned long)_getpid());
      FILE *into = fopen(temp, "wb");
      int byte;
      while ((byte = fgetc(stdin)) != EOF) fputc(byte, into);
      fclose(into);
      char env[1300];
      sprintf(env, "FAKE_CURL_STDIN=%s", temp);
      _putenv(env);
      char **through = malloc((count + 2) * sizeof(char *));
      through[0] = "node"; through[1] = script;
      for (int i = 1; i < count; i++) through[i + 1] = words[i];
      through[count + 1] = NULL;
      int status = _spawnvp(_P_WAIT, "node", (const char *const *)through);
      remove(temp);
      return status;
    }`);
  execFileSync('clang', [path.join(home, 'fake-curl.c'), '-o', fakeCurl], { stdio: 'inherit' });
}
writeFileSync(`${fakeCurl}${windows ? '.js' : ''}`, `#!/usr/bin/env node
const fs = require('fs');
const config = process.env.FAKE_CURL_STDIN ? fs.readFileSync(process.env.FAKE_CURL_STDIN, 'utf8') : fs.readFileSync(0, 'utf8');
if (!config.includes('\\nurl = "https://api.sheepit-renderfarm.com/')) {
  const { status, stdout, stderr } = require('child_process').spawnSync('curl', process.argv.slice(2), { input: config });
  process.stdout.write(stdout);
  process.stderr.write(stderr);
  process.exitCode = status;
} else for (const request of config.split(/^next$/m)) {
  const value = (name) => JSON.parse(request.match(new RegExp('^' + name + ' = (".*")$', 'm'))?.[1] ?? '""');
  const url = value('url');
  if (!url.includes('/api/v9')) {
    // The farm's client jar: a HEAD that offers it, then the file itself.
    if (request.includes('\\nhead\\n')) {
      process.stdout.write('HTTP/1.1 200 x\\r\\nContent-Disposition: attachment; filename="sheepit-client-7.26305.0.jar"\\r\\n\\r\\n');
    } else {
      fs.writeFileSync(request.match(/^output = "(.*)"$/m)[1], 'not a jar, but the stand-in for Java is');
    }
    continue;
  }
  const [, route] = url.split('/api/v9');
  const [, uploads, token, , number] = route.split('/');
  const method = value('request');
  if (method === 'PUT') {
    setTimeout(() => {
      try {
        fs.writeFileSync(${JSON.stringify(home)} + '/received/' + token + '.' + number, fs.readFileSync(value('data-binary').slice(1)));
        console.log('\\nstatus 200');
      } catch (error) { console.error(error.message); process.exitCode = 26; }
    }, 300);
    continue;
  }
  const blend = { path: 'film.blend', problem: null, blend: { start_frame: 1, end_frame: 1 } };
  const answer = route === '/session' ? { csrf_token: 'x', user: { id: 'someone' } }
    : route === '/project-creation' ? { problem: null, must_render_first: false }
    : route === '/users/someone/profile/projects' && !process.env.LIST_FAILS ? { projects: [{ id: 1, name: 'a', status: 'waiting', percent: 0, blocked: false }, { id: 2, name: 'b', status: 'rendered', percent: null, blocked: false }] }
    : route === '/project-uploads' ? { token: JSON.parse(value('data-raw')).name, part_size: 1000, parts: 10 }
    : route === '/projects' ? { id: 3 }
    : uploads === 'project-uploads' ? { status: 'finished', problem: null, name: token, files: [blend] }
    : null;
  process.stdout.write('HTTP/1.1 ' + (answer ? 200 : 404) + ' x\\r\\n\\r\\n' + JSON.stringify(answer ?? { error: { message: 'unexpected ' + route } }));
}
`, { mode: 0o755 });

// Three submits at the same time must each send their own file, whole.
async function submitSeveralAtOnce() {
  const received = path.join(home, 'received');
  mkdirSync(received);

  // What a killed submit left two days ago goes away, what one is using now stays.
  const twoDaysAgo = Date.now() / 1000 - 2 * 86_400;
  mkdirSync(own('upload-old'));
  writeFileSync(own('upload-old', '0'), 'x');
  utimesSync(own('upload-old'), twoDaysAgo, twoDaysAgo);
  mkdirSync(own('upload-in-use'));

  const films = ['a', 'b', 'c'];
  const results = await Promise.all(films.map((film) => {
    const file = path.join(home, `${film}.blend`);
    writeFileSync(file, film.repeat(10_000));
    return new Promise((resolve) => {
      execFile(program, ['submit', file], { env: { ...env, ...(film === 'c' && { LIST_FAILS: '1' }) }, timeout: 60_000 }, (error, stdout, stderr) => resolve({ error, stdout, stderr }));
    });
  }));
  for (const [i, film] of films.entries()) {
    console.log(`> sheepit submit ${film}.blend\n${results[i].stdout}${results[i].stderr}`);
  }
  for (const [i, film] of films.entries()) {
    assert.equal(results[i].error, null);
    // Without the list of projects there is no warning, but the submit goes on.
    if (film === 'c') assert.equal(results[i].stderr, '');
    else assert.match(results[i].stderr, /on the farm: 1\. /);
    const sent = Array.from({ length: 10 }, (_, part) => readFileSync(path.join(received, `${film}.blend.${part}`), 'utf8')).join('');
    assert.ok(sent === film.repeat(10_000), `${film}.blend arrived with other bytes`);
  }
  assert.deepEqual(readdirSync(own()).filter((name) => name.startsWith('upload')), ['upload-in-use']);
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
assert.deepEqual(readdirSync(own()).filter((name) => name !== 'curl'), [], 'the download was left behind');
// Paused, so that this made-up login is not sent to the website.
askGalleton(['pause', '--seconds', '3600', 'sheepit']);
askGalleton(['connect', 'sheepit'], JSON.stringify({ provider: 'sheepit', cookie_origin: 'https://api.sheepit-renderfarm.com', set_cookies: ['REMEMBERME=made-up; Path=/; Max-Age=604800; Secure; HttpOnly'] }));
assert.equal(sheepit('_login').said, 'REMEMBERME=made-up');
if (!windows) await submitSeveralAtOnce(); // a script cannot take the place of curl.exe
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
