import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, chmodSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { playwrightBrowser, exportPng } from "../skills/map-design/scripts/lib/export.mjs";

const dir = () => mkdtempSync(join(tmpdir(), "map-design-browser-"));

test("PNG export finds a Chromium that Playwright installed, headless shell first", () => {
  const layout = {
    linux: ["chrome-linux64/chrome", "chrome-headless-shell-linux64/chrome-headless-shell"],
    darwin: ["chrome-mac/Chromium.app/Contents/MacOS/Chromium", "chrome-mac/headless_shell"],
    win32: ["chrome-win64/chrome.exe", "chrome-headless-shell-win64/chrome-headless-shell.exe"],
  }[process.platform];
  if (!layout) return;
  const root = dir();
  const make = (rel) => {
    const file = join(root, rel);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, "");
    chmodSync(file, 0o755);
    return file;
  };
  make(`chromium-1300/${layout[0]}`);
  make(`chromium_headless_shell-1100/${layout[1]}`);
  const shell = make(`chromium_headless_shell-1200/${layout[1]}`);
  const saved = process.env.PLAYWRIGHT_BROWSERS_PATH;
  process.env.PLAYWRIGHT_BROWSERS_PATH = root;
  try {
    assert.equal(playwrightBrowser(), shell);
  } finally {
    if (saved == null) delete process.env.PLAYWRIGHT_BROWSERS_PATH;
    else process.env.PLAYWRIGHT_BROWSERS_PATH = saved;
  }
});

test("PNG export never asks for a keychain or keyring password", { skip: process.platform === "win32" && "the stand-in browser is a shell script" }, () => {
  const root = dir();
  const log = join(root, "args.txt");
  const fake = join(root, "browser.sh");
  // A stand-in browser that records its arguments and writes the screenshot it was asked for.
  writeFileSync(fake, `#!/bin/sh\nprintf '%s\\n' "$@" > '${log}'\nfor a in "$@"; do case "$a" in --screenshot=*) : > "\${a#--screenshot=}";; esac; done\n`);
  chmodSync(fake, 0o755);
  const saved = process.env.MAP_DESIGN_BROWSER;
  process.env.MAP_DESIGN_BROWSER = fake;
  try {
    const r = exportPng('<svg viewBox="0 0 10 10"></svg>', 10, 10, join(root, "map.png"));
    assert.equal(r.ok, true, r.reason);
  } finally {
    if (saved == null) delete process.env.MAP_DESIGN_BROWSER;
    else process.env.MAP_DESIGN_BROWSER = saved;
  }
  const args = readFileSync(log, "utf8").split("\n");
  assert.ok(args.includes("--use-mock-keychain"), "macOS would ask for the login keychain password");
  assert.ok(args.includes("--password-store=basic"), "a Linux desktop could ask to unlock its keyring");
});
