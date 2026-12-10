import { test } from "node:test";
import assert from "node:assert/strict";
import { toHtml } from "../skills/map-design/scripts/lib/html.mjs";
import { render } from "../skills/map-design/scripts/lib/render.mjs";
import { EDITORIAL, POSTER } from "../skills/map-design/scripts/lib/themes.mjs";

const svg = '<svg viewBox="0 0 10 10"></svg>';
const frameBg = (html) => html.match(/\.frame \{[^}]*background: ([^;]*);/)[1];

test("the HTML page refuses a width or height that is not a positive number", () => {
  for (const field of ["width", "height"]) {
    for (const bad of [undefined, null, "", "abc", NaN, Infinity, -1, 0, "1200; } body { display: none", {}]) {
      assert.throws(() => toHtml({ svg, width: 10, height: 10, [field]: bad }), { name: "TypeError", message: new RegExp(`^${field} must be`) }, `${field} ${String(bad)}`);
    }
  }
  const html = toHtml({ svg, width: " 800 ", height: 600.5 });
  assert.match(html, /max-width: 800px;/, "only the checked number reaches the page");
  assert.match(html, /c\.width = 800 \* 2; c\.height = 600\.5 \* 2;/);
});

test("the HTML page falls back to a transparent background for anything but a plain colour", () => {
  const injections = [
    "red; } body { display: none",
    "red</style><script>alert(1)</script>",
    "url(javascript:alert(1))",
    "expression(alert(1))",
    "rgb(0,0,0);x:y",
    "rgb(var(--x))",
  ];
  for (const bg of injections) {
    const html = toHtml({ svg, width: 10, height: 10, bg });
    assert.equal(frameBg(html), "transparent", bg);
    assert.ok(!html.includes(bg), `${JSON.stringify(bg)} must not reach the page`);
  }
  for (const bg of [undefined, null, 42, ["#fff"], {}, "", "#abcde", "red\n"]) {
    assert.equal(frameBg(toHtml({ svg, width: 10, height: 10, bg })), "transparent", `bg ${JSON.stringify(bg)}`);
  }
});

test("the HTML page keeps valid colours and every theme background unchanged", () => {
  const themes = [...Object.values(EDITORIAL), ...Object.values(POSTER)].map((t) => t.bg);
  const colours = ["transparent", "steelblue", "#abc", "#abcd", "#AABBCC", "#aabbccdd", "rgb(10, 20, 30)", "rgba(10,20,30,.5)", "rgb(10 20 30 / 50%)", "hsl(120, 50%, 50%)", "hsla(120 50% 50% / .5)"];
  for (const bg of [...themes, ...colours]) assert.equal(frameBg(toHtml({ svg, width: 10, height: 10, bg })), bg);
});

test("the HTML page refuses input that is not the renderer's own SVG", () => {
  for (const bad of [undefined, null, 42, "", "<div></div>", '<?xml version="1.0"?><svg></svg>', "<svgx></svgx>", "<svg></svg><a></a>", '<svg><g a="1"']) {
    assert.throws(() => toHtml({ svg: bad, width: 10, height: 10 }), { name: "TypeError", message: /svg must be a string of SVG markup/ }, `svg ${JSON.stringify(bad)}`);
  }
  const refused = [
    ["<svg><script>alert(1)</script></svg>", /<script> or <foreignObject>/],
    ["<svg><SCRIPT>alert(1)</SCRIPT></svg>", /<script> or <foreignObject>/],
    ["<svg><foreignObject><div>x</div></foreignObject></svg>", /<script> or <foreignObject>/],
    ['<svg onload="alert(1)"></svg>', /event handler attributes, found onload/],
    ["<svg/ONLOAD=alert(1)></svg>", /event handler attributes, found ONLOAD/],
    ['<svg><g x=">" onmouseover=alert(1)></g></svg>', /event handler attributes, found onmouseover/],
    ["<svg><img src=x onerror=alert(1)></svg>", /event handler attributes, found onerror/],
    ['<svg><a href="javascript:alert(1)"><text>x</text></a></svg>', /javascript: URLs, found one in href/],
    ["<svg><a xlink:href=' JavaScript:alert(1)'><text>x</text></a></svg>", /javascript: URLs, found one in xlink:href/],
    ['<svg><iframe src="javascript:alert(1)"></iframe></svg>', /javascript: URLs, found one in src/],
    ['<svg><a href="java\tscript:alert(1)"><text>x</text></a></svg>', /javascript: URLs, found one in href/],
    ['<svg><a href="java\nscript:alert(1)"><text>x</text></a></svg>', /javascript: URLs, found one in href/],
    ['<svg><a href="&#106;avascript:alert(1)"><text>x</text></a></svg>', /character references other than/],
    ['<svg><a href="javascript&colon;alert(1)"><text>x</text></a></svg>', /character references other than/],
    ['<svg><p></p><iframe srcdoc="x"></iframe></svg>', /elements the renderer writes, found <p>/],
    ["<svg><div>x</div></svg>", /elements the renderer writes, found <div>/],
    // HTML splits a tag only on space, tab, line feed, form feed and carriage return.
    // After "=", a no-break space or another Unicode space starts an unquoted value,
    // so the browser reads the rest of the quoted text as real attributes.
    ...["\u00a0", "\u000b", "\ufeff", "\u2028", "\u3000"].map((s) => [`<svg x=${s}"a onload=alert(1) "></svg>`, /event handler attributes, found onload/]),
    ['<svg></svg><a x=\u00a0"b tabindex=0 autofocus onfocus=alert(1) "></a></svg>', /event handler attributes, found onfocus/],
    ['<svg><a\u00a0x="y onclick=alert(1) "><text>x</text></a></svg>', /event handler attributes, found onclick/],
    ['<svg><g <x a="1"></g></svg>', /"<" inside a tag, found one in <x/],
    ['<svg><g a="1"</svg>', /"<" inside a tag, found one in </],
    // The page writes hover data, such as street names like O'Connell, right after
    // the svg, so anything the svg leaves open would swallow that data.
    ["<svg><image href=\"data:image/png;base64,AAAA\" a='x></svg>", /quoted value open, found one in a/],
    ['<svg><g a="x></g></svg>', /quoted value open, found one in a/],
    ['<svg><a href="java\tscript:alert(1)//><text>x</text></a></svg>', /quoted value open, found one in href/],
    ['<svg><!-- <g a=" --><a href="javascript:alert(1)"><text>x</text></a>" --></svg>', /comments, CDATA/],
    ["<svg><![CDATA[x]]></svg>", /comments, CDATA/],
    ['<svg><?x?></svg>', /comments, CDATA/],
    // An end tag can leave a quote open too. Inside desc and title the browser
    // parses HTML again, and after the root element closes it is back in the
    // page, so a style or title tag there would take the rest of the page as text.
    ["<svg><g></g x='></svg>", /end tag with anything after its name/],
    ["<svg><g></ g></svg>", /end tag with anything after its name/],
    ["<svg><desc><style>x</style></desc></svg>", /only text inside <desc>, found <style>/],
    ["<svg><title><title>x</title></title></svg>", /only text inside <title>, found <title>/],
    ["<svg><g></svg>", /close its elements in order, found <\/svg> before <\/g>/],
    ["<svg><svg></svg>", /found <svg> left open/],
    ["<svg></svg><style>x</style></svg>", /end where its root element closes, found <style>/],
    ["<svg/><g></g></svg>", /end where its root element closes, found <g>/],
    ["<svg></p><style>x</style></svg>", /elements the renderer writes, found <\/p>/],
  ];
  for (const [bad, message] of refused) assert.throws(() => toHtml({ svg: bad, width: 10, height: 10 }), message, bad);
});

test("the SVG check stays fast on tags that never close", () => {
  const unclosed = "<svg>" + "<g ".repeat(20000) + "</svg>";
  const start = performance.now();
  assert.throws(() => toHtml({ svg: unclosed, width: 10, height: 10 }), /"<" inside a tag/);
  assert.ok(performance.now() - start < 1000, "a scan that restarts at every tag would take seconds here");
});

test("the HTML page embeds renderer SVG unchanged, even when its text mentions handlers or javascript:", async () => {
  for (const ok of ["<svg></svg>", "<svg><svg><desc>a &amp; b</desc><g/><path d=\"M0 0\" /></svg></svg>", `\n  ${svg}`]) assert.ok(toHtml({ svg: ok, width: 10, height: 10 }).includes(ok));
  const r = await render({
    kind: "bubbles", value: "v", title: "JavaScript: user groups, online = 87%",
    data: [{ place: "Cairo", v: 1, label: "Ontario=14 onload=1 javascript:void(0)" }],
  });
  assert.match(r.svg, /aria-label="JavaScript: user groups, online = 87%"/);
  assert.match(r.svg, /data-name="Ontario=14 onload=1 javascript:void\(0\)"/);
  const html = toHtml({ svg: r.svg, width: r.width, height: r.height, bg: r.theme.bg });
  assert.ok(html.includes(r.svg));
});
