import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const cli = join(dirname(fileURLToPath(import.meta.url)), "../skills/map-design/scripts/map.mjs");
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });

test("render writes html and svg next to the spec", () => {
  const dir = mkdtempSync(join(tmpdir(), "map-design-test-"));
  writeFileSync(join(dir, "m.json"), JSON.stringify({ kind: "bubbles", value: "v", title: "T", data: [{ place: "Cairo", v: 1 }] }));
  const r = run("render", join(dir, "m.json"), "--no-png");
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(dir, "m.svg")));
  const html = readFileSync(join(dir, "m.html"), "utf8");
  assert.match(html, /Download PNG/);
  assert.doesNotMatch(html, /https?:\/\/(?!www\.w3\.org)/, "the page makes no external requests");
});

test("check exits 2 when rows do not match", () => {
  const dir = mkdtempSync(join(tmpdir(), "map-design-test-"));
  writeFileSync(join(dir, "c.json"), JSON.stringify({ kind: "choropleth", value: "v", data: [{ country: "Narnia", v: 1 }, { country: "Chile", v: 2 }] }));
  const r = run("check", join(dir, "c.json"));
  assert.equal(r.status, 2);
  assert.match(r.stdout, /NOT MATCHED/);
});

test("spec errors print one line, no stack", () => {
  const dir = mkdtempSync(join(tmpdir(), "map-design-test-"));
  writeFileSync(join(dir, "bad.json"), "{ invalid-fixture");
  const r = run("render", join(dir, "bad.json"));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^map-design: .*not valid JSON/);
  assert.doesNotMatch(r.stderr, /invalid-fixture/);
});

test("a custom size without a positive width and height is a spec error", () => {
  const dir = mkdtempSync(join(tmpdir(), "map-design-test-"));
  writeFileSync(join(dir, "s.json"), JSON.stringify({ kind: "bubbles", value: "v", data: [{ place: "Cairo", v: 1 }], size: [1600, 1000] }));
  for (const args of [["check"], ["render", "--no-png"]]) {
    const r = run(args[0], join(dir, "s.json"), ...args.slice(1));
    assert.equal(r.status, 1, args[0]);
    assert.match(r.stderr, /^map-design: size needs a width and height in pixels greater than 0/);
  }
  assert.ok(!existsSync(join(dir, "s.svg")), "render writes nothing");
});

test("find and themes", () => {
  assert.match(run("find", "Lagos").stdout, /place\s+Lagos/);
  assert.match(run("find", "NRT").stdout, /airport\s+NRT/);
  assert.match(run("themes").stdout, /azulejo/);
  assert.match(run("--help").stdout, /Commands/);
});

test("posters are named after the title when there is no place", () => {
  const dir = mkdtempSync(join(tmpdir(), "map-design-test-"));
  const fixture = join(dirname(fileURLToPath(import.meta.url)), "fixtures/mini-osm.json");
  const r = spawnSync(process.execPath, [cli, "poster", "--lat", "50", "--lon", "10", "--title", "Juhu Beach", "--radius", "1", "--osm", fixture, "--no-png"], { encoding: "utf8", cwd: dir });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(dir, "juhu-beach-noir.svg")));
  const pinned = spawnSync(process.execPath, [cli, "poster", "--lat", "50", "--lon", "10", "--title", "Pinned", "--pin", "Our first flat", "--radius", "1", "--osm", fixture, "--no-png"], { encoding: "utf8", cwd: dir });
  assert.equal(pinned.status, 0, pinned.stderr);
  assert.match(readFileSync(join(dir, "pinned-noir.svg"), "utf8"), />Our first flat</);
});
