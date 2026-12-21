# Make a US choropleth map from a CSV

This map shows how the population of each US state and DC changed from
April 2020 to July 2024. The [CSV](states.csv) uses the US Census Bureau's
Vintage 2024 population estimates. Map Design includes the state boundaries,
so you can render the map offline without a map API key.

## With Claude Code or Codex

If you [installed the skill](../../README.md#install), download the raw
[spec.json](spec.json) and [states.csv](states.csv) files into the same
folder. Ask your agent to work from there.

> Use Map Design to check spec.json against states.csv. Join the rows to US
> states by fips and shade them by change. Tell me if any rows are unmatched
> or duplicated. Export HTML and SVG only, using the bundled boundaries.

## With Node.js

From the [repository root](../../README.md#use-it-without-an-agent), run
these commands with Node.js 20 or newer. You can skip `npm install`.

```bash
node skills/map-design/scripts/map.mjs check examples/us-population-change/spec.json
node skills/map-design/scripts/map.mjs render examples/us-population-change/spec.json --out out/us-change --no-png
```

The check writes nothing. Expect a valid 1600 × 1000 map with no warnings
or unmatched rows. Open `out/us-change.html` and hover over California
(`-0.31%`) and Texas (`7.35%`). You can edit `out/us-change.svg` in a vector
editor.

## Use your own CSV

Try changing `"join": "fips"` to `"join": "state"` in a copy of the spec
beside the CSV. Run the commands with the new spec path. The colours should
stay the same because the state names and FIPS codes identify the same areas.

For another dataset, set `data` to the CSV path relative to the spec, `join`
to your state column and `value` to a rate or share. Keep FIPS codes like
`01` as text in your spreadsheet.

The Census CSV already has the percentage in `change`, calculated as
`100 × (pop2024 - pop2020) / pop2020`. The `%` suffix only adds the symbol.
Update the title, legend, source and [colour scale](../../skills/map-design/references/spec.md#choropleth)
to match your data. Remove the Census subtitle and note if they no longer apply.

Run `check` again. For `NOT MATCHED`, check the state name or code in the
reported data row. If two rows match one state, the renderer warns you and
keeps the first. Check why the rows repeat and use one row per state.
