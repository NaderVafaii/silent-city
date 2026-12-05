# SILENT CITY · 東京

An animated ASCII street in Tokyo at night. You stand on one sidewalk and watch the other side of the street: shops, neon, traffic and people going about their evening.

**Live:** https://nadervafaii.github.io/silent-city/

Every page load builds a new street from scratch:

- **Shops:** ramen, izakaya, konbini, arcade, karaoke, sushi, cafe, bar, pachinko, laundry, barber, takoyaki, florist and more. Also alleys, a shrine gate, parking lots and vending-machine corners.
- **Signs:** in English and Japanese. Some are plain, some are lit boxes. Others are neon tubes that flicker, blink or cycle colours, LED screens, tickers and bulb borders.
- **People:** walk, wait at the light, cross the street, smoke, eat, drink, listen to music, look at their phones, hail taxis and take the bus. There are kids, school groups, families, dogs, buskers, touts and tourists. Each person is built from many random parts (hair, hats, glasses, masks, clothes, bags, what they carry), so repeats are rare.
- **Traffic:** cars, taxis (空車/賃走), buses, trucks, scooters, police cars and cyclists. They obey the traffic lights.
- **Conditions:** dusk, night or late night, with clear sky, rain (the wet road reflects the neon), snow or sakura. Sometimes a train goes by on the viaduct.

## Controls

| key | |
|---|---|
| click / `R` / `Enter` | new street |
| `space` | pause |
| `+` / `-` | zoom (detail) |
| `F` | fullscreen |
| `H` | hide the HUD |

Add `?seed=anything` to the URL to get the same street every time. For example, `?seed=tokyo` always gives the same layout. The HUD shows the current seed.

## How it works

The scene is a grid of text cells, about 320×110 on a 1080p screen. It is drawn with WebGL from a glyph atlas. The renderer combines several kinds of characters:

- ASCII
- box drawing
- half blocks, used for 2× vertical resolution
- braille, used for 2×4 sub-pixels (wires, rain, smoke and faces)
- Japanese glyphs

Each cell has a foreground colour, a background colour and an "emission" value. A bloom pass reads the emission so neon actually glows.

The source is in `src/`. `node build.js` puts it all into one self-contained `index.html`. No dependencies are needed; the page only loads fonts from Google Fonts.

All shop names, slogans and brands are made up.
