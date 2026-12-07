# SILENT CITY · 東京

An animated ASCII street in Tokyo. You stand on one sidewalk and watch the other side of the street: shops, neon, traffic and people going about their day or night.

**Live:** https://nadervafaii.github.io/silent-city/

Every page load builds a new street from scratch:

- **Shops:** ramen, izakaya, konbini, arcade, karaoke, sushi, cafe, bar, pachinko, laundry, barber, takoyaki, florist and more. Also alleys, a shrine gate, parking lots and vending-machine corners.
- **Signs:** in English and Japanese. Some are plain, some are lit boxes. Others are neon tubes that flicker, blink or cycle colours, LED screens, tickers and bulb borders. The sky-blue **podspace** sign with its box logo takes one of the street's billboard spots (a wall billboard, an LED screen or a rooftop board). The spot is random and the sign is sized like the other billboards.
- **People:** walk, wait at the light, cross the street, smoke, eat, drink, listen to music, look at their phones, hail taxis and take the bus. There are kids, school groups, families, dogs, buskers, touts and tourists. Each person is built from many random parts (hair, hats, glasses, masks, clothes, bags, what they carry), so repeats are rare.
- **Traffic:** cars, taxis (空車/賃走), buses, trucks, limousines, police cars, ambulances and fire engines (with sirens and flashing lights), and cyclists. There are seven kinds of motorcycle: sport, naked, cruiser, scooter, cub, vespa and maxi-scooter, some carrying a passenger or a delivery box. Vehicles obey the traffic lights.
- **Conditions:** day (blue sky and sun), dusk, night or late night, with clear sky, rain (the wet road reflects the neon), snow or sakura. Sometimes a train goes by on the viaduct.
- **Live:** turn on live and the street follows your own clock. Day, dusk, night and late night arrive at their real times, and sunrise and sunset move with the season.

## Controls

Everything works with the mouse as well as the keyboard. The text menu in the bottom-left corner is clickable. It fades out when the mouse rests and comes back as soon as the mouse moves.

| click in the menu | key | what it does |
|---|---|---|
| `T 夜 night` | `T` | change the time of day (day → dusk → night → late night) |
| `W 雨 rain` | `W` | change the weather (clear → rain → snow → sakura) |
| `R random` | `R` / `Enter` | randomize everything (in live mode the time stays live) |
| `L live` | `L` | follow the real clock (shows `● live 14:32`). It is remembered for next time; choosing a time with `T` turns it off |
| `N new street` | `N` | a new street, keeping the time and weather |
| `−` / `+` | `-` / `+` | zoom |
| `space pause` | `Space` | pause / play |
| `F fullscreen` | `F` | fullscreen (double-clicking the street also works) |
| `H hide` | `H` | hide the menu |

Changing the time or the weather keeps the same street, with the same shops in the same places.

You can also put the settings in the URL:
- `?seed=anything` gives the same street every time, for example `?seed=tokyo`.
- `&time=day|dusk|night|late` sets the time of day.
- `&live=1` turns on live mode (`&live=0` turns it off).
- `&weather=clear|rain|snow|sakura` sets the weather.

## On an Android TV box, as the screen saver

`android/` holds a small Android TV app. It shows the street as the TV's screen saver (Settings → Device Preferences → Screen saver → **Silent City**) and as an app you can open from the home screen. The page is bundled inside the app, so it works offline.

- The screen saver runs the page with `?tv=1`: no menu, live time, a new street every 15 minutes (`&rotate=minutes`, `0` turns it off) and at most 30 frames a second (`&fps=`).
- When you open it as an app, the remote works: **OK** random · **▲** time · **▼** weather · **▶** new street · **◀** live · **Back** closes it. The arrow keys also work in a browser.
- **Download:** [`android/silent-city-tv.apk`](android/silent-city-tv.apk) (Android 7 or newer). Copy it to the box (a USB stick and a file manager work) and install it, allowing installs from that app if asked. Then choose **Silent City** under Settings → Device Preferences → Screen saver.
- The page inside the app is a copy taken when the APK was built. Changes to the website reach the TV only with a new APK.
- To build it: `node build.js && python3 android/build.py`. You need Java and Python, not the Android SDK. It is signed with `android/signing.p12`. The key is in git but locked with a password only the owner has. Give the password with `SILENTCITY_KEY_PASS=…` or type it in when asked. Every new version must be signed with this key, or the TV won't install it over the old one.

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
