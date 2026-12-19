# E2E Smoke Tests

This document explains what the GitHub Desktop end-to-end smoke tests cover,
how to run them locally, and which files implement the test harness.

## Overview

The smoke suite uses Playwright's Electron support to launch the real Desktop
application and drive a small set of critical user paths. The focus is not broad
UI coverage. The suite is intended to protect the app's highest-risk integration
boundaries:

- app startup and first-run flow
- opening an existing repository
- committing and switching branches
- updater state transitions and platform-specific update behavior

The suite runs serially in one Electron session to keep local test runs short.

## What The Suite Covers

The current smoke spec lives in `app/test/e2e/app-launch.e2e.ts` and covers:

- launching Desktop and completing the welcome flow
- opening the smoke repository from disk
- verifying the changed file appears in the diff
- creating a commit
- creating a branch and switching back
- verifying startup update checks against the mock update server
- verifying About dialog update states
- verifying update-available and quit-during-download behavior

These tests intentionally mix UI assertions with repository-level verification by
checking Git state directly in the smoke repository.

## File Layout

The main files added or changed for the E2E harness are:

- `app/test/e2e/app-launch.e2e.ts`
  - the smoke suite itself
- `app/test/e2e/e2e-fixtures.ts`
  - Playwright/Electron fixtures, launch mode selection, tracing, video output,
    and Windows updater cleanup
- `app/test/e2e/mock-update-server.ts`
  - an in-process HTTP server used to simulate updater responses for macOS and
    Windows
- `app/test/e2e/test-helpers.ts`
  - helpers for creating and validating the smoke test repository
- `app/test/e2e/playwright.config.ts`
  - Playwright configuration for the smoke suite

## How The App Is Launched

The fixture supports three effective launch modes.

### Installed app

If `DESKTOP_E2E_APP_PATH` is set, the fixture launches the executable at that
path. Use an installed test build configured to reach the mock update server.

This matters most on Windows, where Squirrel update behavior depends on running
from a real installed application layout.

### Packaged app

If `DESKTOP_E2E_APP_PATH` is not set and `DESKTOP_E2E_APP_MODE` is not set to
`unpackaged`, the fixture resolves the packaged app path from `dist` and launches
that executable directly.

This is the default E2E mode.

### Unpackaged app

If `DESKTOP_E2E_APP_MODE=unpackaged`, the fixture launches `out/main.js`
instead of a packaged executable.

This mode exists for local iteration. It avoids the need to fully package and
sign the app just to run the smoke suite while still using a production webpack
bundle and staged resources.

## Local Commands

The branch adds two ways to run the suite locally.

### Packaged mode

```bash
npm run test:e2e:packaged
```

This builds a packaged production app and then runs the E2E suite.

### Unpackaged mode

```bash
npm run test:e2e:unpackaged
```

This builds a production-configured staged app in `out/` and runs the same E2E
suite against `out/main.js`.

The unpackaged build path uses `DESKTOP_SKIP_PACKAGE=1` so `script/build.ts`
stages the app without invoking the final packaging step.

### Default alias

```bash
npm run test:e2e
```

This remains the packaged path and is equivalent to `npm run test:e2e:packaged`.

## Smoke Repository Setup

The suite uses a throwaway local Git repository created in the system temp
directory.

`app/test/e2e/test-helpers.ts` is responsible for:

- creating the repository
- initializing Git
- configuring a local author name and email
- creating an initial commit
- adding an uncommitted smoke file used by the tests

The tests then verify Desktop's behavior both through the UI and by checking the
repository state directly with Git commands.

## Updater Testing

Updater behavior is tested through a local HTTP server defined in
`app/test/e2e/mock-update-server.ts`.

### Build-time updater URL override

`app/app-info.ts` uses `DESKTOP_E2E_UPDATES_URL` to direct E2E builds to the
local mock update server. The default changelog path for these builds is
`/changelog.json` on the same server. Use `DESKTOP_E2E_CHANGELOG_URL` to
override that path.

### macOS behavior

For macOS, the mock server serves a Squirrel.Mac-style JSON response.

- `no-update` returns HTTP 204
- `update-available` returns a JSON payload with a fake zip URL

The fake download stays open rather than completing, which keeps the app in the
"Downloading update…" state without requiring a valid signed update archive.

### Windows behavior

For Windows, the mock server serves Squirrel.Windows-style responses.

- requests for `RELEASES` receive a text manifest
- requests for `.nupkg` receive a fake long-lived binary response

This is necessary because Windows updater behavior does not use the macOS JSON
contract.

### Mock server control plane

The mock server exposes a simple control surface under `/_control/`.

The tests use it to:

- switch between `no-update` and `update-available`
- reset the captured request log
- inspect which requests the app made

## Windows-Specific Notes

Windows updater coverage requires an installed test build. Set
`DESKTOP_E2E_APP_PATH` to the installed executable and run
`npm run test:e2e:run:packaged`. Use an isolated test environment because
the fixtures terminate `Update.exe` and `GitHubDesktop.exe` process trees by
name during teardown.

## Videos, Traces, and Diagnostics

The suite writes output to `playwright-videos`.

Artifacts include:

- Playwright videos recorded through the Electron fixture
- trace zip files saved from the Playwright context

The fixture also forwards renderer console errors and page errors to the test log
to make failures easier to diagnose when the app dies before Playwright can make
useful assertions.

## Limitations And Tradeoffs

- The suite is intentionally narrow. It protects critical integration paths, not
  the entire UI surface.
- Updater tests simulate update availability rather than downloading valid
  signed release artifacts.
- Windows updater tests require an installed app.
- Local unpackaged mode is meant for fast iteration, not as a perfect substitute
  for packaged/install-time validation.

## When To Use Which Mode

- Use `npm run test:e2e:unpackaged` when iterating locally on the smoke suite or
  nearby app behavior.
- Use `npm run test:e2e:packaged` when you need parity with the packaged runtime.
- Use `DESKTOP_E2E_APP_PATH` to test an installed build.
