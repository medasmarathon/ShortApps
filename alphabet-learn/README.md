# Wobblets ABC

A playful alphabet app for toddlers. The letters are little creatures called Wobblets, and there are
sixteen places to meet them. It is one small web app that runs in a browser for testing and is wrapped
in an Android APK and an iPhone/iPad app of about 180 KB each. It works offline and stops completely when it leaves
the screen. It asks for no permissions, unless a grown-up turns on the speaking game, which needs the microphone.

## Run it in a browser

    npm run dev

Open http://localhost:5173. The command also prints an address you can open on a phone on the same Wi-Fi.
Jump straight to a game with `?game=trace&letter=B` (game names are in the table below, plus `mix`).

## Build the APK

    npm run apk                 # makes dist/wobblets-abc.apk
    npm run apk -- --install    # also installs it on a phone connected by USB

This needs a JDK (11 or newer) and an Android SDK with build-tools 30+ and a platform of android-30+.
There is no Gradle and nothing to download. You can also copy the APK to a phone and open it
(allow "install unknown apps" when asked). It runs on Android 7 and newer.

The first build creates `android/wobblets.keystore`, which signs the app. It is not in git. Keep a copy:
phones only accept an update signed with the same key. For a store release, use your own key through
`WOBBLETS_KEYSTORE` and `WOBBLETS_KEYSTORE_PASS` (key alias `wobblets`).

## Build the iPhone and iPad app

    pip install ziglang==0.16.0    # once; a compiler that can target iOS (0.17.1 cannot link this app)
    npm run ipa                    # makes dist/wobblets-abc.ipa

This works on Windows, without a Mac or Xcode. It runs on iOS 14 and newer.

An iPhone only installs apps signed for an Apple ID, so this file cannot simply be opened on the phone. From Windows:

1. Install [Sideloadly](https://sideloadly.io) and Apple's own iTunes (from apple.com, not the Microsoft Store).
2. Connect the iPhone by USB, drop `wobblets-abc.ipa` on Sideloadly, enter an Apple ID and press Start.
3. On the phone, turn on Settings > Privacy & Security > Developer Mode (iOS 16 and newer; the phone restarts),
   then trust the Apple ID under Settings > General > VPN & Device Management.

With a free Apple ID the app stops opening after 7 days. Install it again the same way, without deleting it first,
and the child's progress stays. A paid Apple developer account makes that a year. The App Store itself needs a paid
account and a build made with Xcode.

If the app opens but something is missing, look first at `ios/apple.h`: it holds the Apple declarations we use,
written out by hand because Apple's SDK only comes with Xcode.
After a push that touches the iPhone code, GitHub checks it against that SDK and starts the app in a simulator
(`.github/workflows/wobblets-ios.yml`); the screenshots are attached to the run.

## What the child can do

| Place | Game | What the hands do | What it teaches |
| --- | --- | --- | --- |
| House | `meet` | poke, fling, swipe | letter names, first words |
| Road | `trace` | push a ladybug along the letter | stroke order |
| Night sky | `sketch` | draw freely; the app recognises the letter | writing from memory |
| Bubbles | `pop` | pop with many fingers | spotting a letter in a crowd |
| Tree | `tree` | shake the phone, or rub or tap the leaves; drag fruit | spotting, sorting |
| Window | `fog` | wipe the foggy glass | remembering a shape |
| Nest | `match` | drag babies to their mamas | capital and small pairs |
| Broken A | `build` | fit the pieces together | how letters are made |
| Monster | `feed` | drag pictures into its mouth | first sounds |
| Magnifier | `hunt` | touch every "a" in "banana", or pick the word that has one | letters inside words |
| Train | `train` | load the cars | alphabet order, spelling |
| Hedge maze | `maze` | lead the baby letter along the paths; later, fetch a key first | small and capital pairs, planning a way |
| Slingshot | `sling` | pull back, aim along the dots, let go | spotting, aiming |
| Tap and pipes | `pipes` | turn pipes until the water reaches the right flower | spotting, thinking ahead |
| Cauldron | `potion` | add the letters in order, then stir round and round | spelling |
| Sleeping S (only when turned on) | `say` | say what is in the picture to wake the letter | speaking, first words |
| Xylophone | `sing` | slide and tap; A to Z plays the tune | the ABC song |

The big red button is a surprise adventure: one letter in four different games, then a new letter.

Each letter has a flower with fourteen petals, one for every different game it has been practised in. Games start
with A–E, and another letter joins whenever one reaches three petals. Wrong answers are never punished: the
letter says its own name and the child tries again. After eight quiet seconds the app gives a hint. The drawing game waits for
an unfinished letter, and ignores dots and lines beside the big letter.

Grown-ups: press and hold the button in the bottom corner for two seconds for music, voice, letter shapes,
the speaking game, progress and reset.

### The speaking game

It is off until a grown-up switches it on and allows the microphone; then it adds a seventeenth place and a fifteenth
petal. The phone's own speech recognition listens, only while the microphone on the screen is green. The app never
stores the sound. Recognition happens on the phone where that is possible (Android 12+ or an offline English pack, and
most iPhones since the XS); otherwise Google or Apple does it over the internet. In a desktop browser it is the browser
maker's service.

The app only checks for the one word in the picture and is generous: "tat", "kitty" or "it is a cat" all count for
"cat", and the third try always counts. If recognition does not work, the child simply says the word along with the app.
The matching is `matches()` in `web/js/listen.js`.

## Test

    npm install    # once, for the test driver only
    npm test       # plays all games with all 26 letters in Edge or Chrome, about 15 minutes
    npm test -- trace flow    # only some

## Where things are

    web/js/glyphs.js     every letter as handwriting strokes; used for display, tracing, puzzles and recognition
    web/js/words.js      picture words; to add one see scripts/fetch-pics.mjs
    web/js/games/        one file per game
    web/js/listen.js     the microphone and whether that was the word
    web/js/audio.js      music and sound effects, synthesised live
    web/js/store.js      progress and choosing the next letter
    android/             manifest, icon and one Java class (full-screen WebView, speech, listening, vibration)
    ios/                 the same for iPhone: Info.plist, icons and one Objective-C file (plus shake)

The web code avoids newer CSS and JS on purpose, so tablets with an old WebView (Chrome 66) can run it.

## Credits

Tunes are traditional or public domain: Twinkle Twinkle / the ABC song, Mary Had a Little Lamb, Old MacDonald,
Row Your Boat, London Bridge, Frère Jacques, and Beethoven's Ode to Joy. The arrangements are made in code, so
there are no audio files. Pictures are Microsoft Fluent Emoji (MIT, see `web/pics/LICENSE.txt`). The voice is the
phone's or browser's own text-to-speech; a phone needs an English voice installed.
