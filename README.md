<div align="center">

<a href="https://sheepit.micr.dev"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/sheepit-cli-logo-dark.svg"><img src=".github/assets/sheepit-cli-logo-light.svg" width="720" alt="sheepit-cli"></picture></a>

<p>render other people's blender frames on your computer, then have a render farm render your own films.</p>

  <a href="https://www.npmjs.com/package/sheepit-cli"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/npm/sheepit-cli.svg?variant=secondary&amp;size=xs&amp;logo=false&amp;mode=dark"><img src="https://shieldcn.dev/npm/sheepit-cli.svg?variant=secondary&amp;size=xs&amp;logo=false&amp;mode=light" alt="npm version"></picture></a>
  <a href="https://github.com/Microck/sheepit-cli/actions/workflows/ci.yml"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/github/ci/Microck/sheepit-cli.svg?workflow=ci.yml&amp;branch=main&amp;variant=secondary&amp;size=xs&amp;logo=false&amp;mode=dark"><img src="https://shieldcn.dev/github/ci/Microck/sheepit-cli.svg?workflow=ci.yml&amp;branch=main&amp;variant=secondary&amp;size=xs&amp;logo=false&amp;mode=light" alt="ci status"></picture></a>
  <a href="LICENSE"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/github/license/Microck/sheepit-cli.svg?variant=secondary&amp;size=xs&amp;logo=false&amp;mode=dark"><img src="https://shieldcn.dev/github/license/Microck/sheepit-cli.svg?variant=secondary&amp;size=xs&amp;logo=false&amp;mode=light" alt="license"></picture></a>

</div>

---

`sheepit` is an unofficial terminal cli for [SheepIt](https://www.sheepit-renderfarm.com), the free render farm for blender. you earn points by rendering frames for others, and spend them when others render yours. the cli does both: it runs the official client in the background, and it submits, follows and downloads your own projects. it works on macos, linux and windows, and is written in [blood](https://blood-lang.org).

[documentation](https://sheepit.micr.dev/docs) | [npm](https://www.npmjs.com/package/sheepit-cli) | [commands](https://sheepit.micr.dev/docs/commands) | [github](https://github.com/Microck/sheepit-cli)

## why

the farm has a java app for earning and a website for everything else. this puts both in one command.

- earn in the background, with no window to keep open
- earn overnight: it closes your heavy apps, renders until morning, then reopens the ones it closed
- submit a `.blend`, wait for it and get the frames in a folder, all from a script
- log in once. [galleton](https://github.com/Microck/galleton) renews the website login every day
- nothing is installed outside `~/.sheepit`: the client and its java live there

## install

```bash
npm install -g sheepit-cli
sheepit --version
```

| | earn | submit and download |
|---|---|---|
| macos, apple silicon | yes | yes |
| windows, x86-64 | yes | yes |
| linux, x86-64 | yes | yes |
| linux, arm | no, the official client does not run there | yes |

without npm, take the program for your system from the [latest release](https://github.com/Microck/sheepit-cli/releases/latest). see [install](https://sheepit.micr.dev/docs/install).

## login

SheepIt has two credentials, and you only need the one for the half you use.

| credential | for | setup |
|---|---|---|
| render key | earning | copy it from your SheepIt account page > edit profile > render keys, then run `sheepit login YOUR_LOGIN` |
| website login | your own projects | run `sheepit login YOUR_LOGIN` once |

galleton is a small background service. `sheepit login` sets it up for you, and [the login guide](https://sheepit.micr.dev/docs/login) says how it works. your password is sent to SheepIt once and never saved.

## earn

```bash
sheepit earn start               # render other people's frames, in the background
sheepit earn status
sheepit earn stop                # finishes the current frame first; --now drops it
sheepit earn night 23:30 08:00   # one night: close heavy apps, earn, reopen them
```

`earn night` closes Notion, Discord, Spotify and Slack if they are open. choose others with `--apps "Figma,Slack"`, or none with `--apps ""`. it asks them to quit normally, so an app with unsaved work can refuse and stays open.

at the end time, the current frame gets up to 20 minutes to finish before the apps come back. keep the computer plugged in, with the lid open if it is a laptop.

## render your own films

```bash
sheepit submit film.blend --frames 1-250   # without --frames, uses the range in the file
sheepit status                             # points and projects; add a number for one project
sheepit download 1234567                   # waits until it is done, then saves the frames
sheepit delete 1234567
```

submit an animation once, with all its frames. the farm shares the frames out by itself and renders at most 3 of your projects at once, so splitting it into parts doesn't make it render sooner and can make it wait. over 3,000 frames, you do have to split it.

pack textures into the `.blend` first (file > external data > pack resources), or submit a `.zip` of the project folder. `submit` stops if a file is missing.

**your `.blend` goes to strangers' computers**, because that is how the farm works. SheepIt may also show its thumbnails publicly.

SheepIt accepts up to 2 GB and 3,000 frames per project, and wants 10 frames rendered for others before your first one.

## documentation

full docs live at [sheepit.micr.dev/docs](https://sheepit.micr.dev/docs):

- [log in](https://sheepit.micr.dev/docs/login)
- [earn points](https://sheepit.micr.dev/docs/earn)
- [render your own films](https://sheepit.micr.dev/docs/render)
- [use one login on several machines](https://sheepit.micr.dev/docs/other-machines)
- [troubleshooting](https://sheepit.micr.dev/docs/troubleshooting)

the site source is in `docs-site`.

## development

you need [blood](https://github.com/anomalyco/blood) 0.0.19 and clang 16 or newer.

```bash
blood check && blood test
blood build sheepit.main -o sheepit
node scripts/test-program.mjs ./sheepit                  # tries the program with a stand-in for the client
./sheepit _reference > docs-site/lib/reference.json      # after changing a command or flag
```

blood is new and changes a lot, so the version is pinned in `.github/actions/blood`. there is no download of its compiler for windows yet, so ci has it write the windows program as llvm code on linux and compiles that on windows. https goes through [curl-impersonate](https://github.com/lexiforest/curl-impersonate), which the cli downloads once into `~/.sheepit/curl` and checksums against pinned values, because blood's own tls has not been audited and the farm's protection only takes a browser for a browser.

## disclaimer

this project is not affiliated with SheepIt. the SheepIt name and logo belong to them. earning uses their official client. everything else uses the api behind their website, so a change there can break it.

## license

[mit](LICENSE)
