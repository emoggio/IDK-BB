# IDK BB · BB-16

A tiny 16-step sampler for your phone. It plays your own voice clips (cute words) alongside built-in drums and blips. It's just static files with no build step and no dependencies.

```
love-box/
  index.html   ← page
  style.css    ← the "device"
  app.js       ← audio engine + UI
  sounds/
    kit.json   ← which sound goes on which pad, plus the dedication
    *.wav      ← your recordings
```

## Changing sounds from your phone (easiest)

**Once, on your phone:** open https://emoggio.github.io/IDK-BB/#owner (or **?** → **connect this phone**).
Tap **open github**. The token page is already filled in (name, no expiry, Contents: read and write); just pick
**Only select repositories → IDK-BB**, tap **Generate token**, copy it and paste it into the box. It checks the key right away.

**From then on, on that phone:**
1. **Record:** keep a finger on **mic**, press and hold a pad with another finger, and say the word. Let go, listen, and type the label. (Or tap **mic** once to keep it on, then just hold pads.)
2. **Relabel only:** with mic on, quick-tap a pad.
3. That's it. Each recording and label change saves into this repo by itself a few seconds later, and everyone gets it about a minute after that.

To make the song on screen the one everyone hears (with her name and the screen message), use **share → make this everyone's song**.

The key stays only on the phone you paste it into. Her phone never shows any GitHub options; recordings she makes stay on her phone.

## Adding your own sounds by hand

1. Record each word on your phone with Voice Memos or any recorder. Say one word per clip, close to the mic.
   Don't worry about silence at the start or end: the app trims it and evens out the volume automatically.
2. Export the clips as `.m4a`, `.mp3` or `.wav` and drop them into `sounds/`.
3. Edit `sounds/kit.json`. There are 16 pads: the first 8 are your words, the last 8 are built-in synth sounds.

```json
{ "name": "babe", "file": "babe.m4a" }
{ "name": "kick", "synth": "kick" }
```

The built-in synths are a small techno/house drum machine: `kick clap hat ohat rim bell bass stab` (plus the older `snare blip pew chime`). You can swap any of them for a recording, or use more than 8 words.

The `"name"` is the text printed on the pad, so when you change a word's file, change its name too. Keep names to about 6 letters so they fit.
(On a phone you can also relabel a pad without touching files: turn on MIC and tap the pad. That label only lives on that phone.)

Also set `"to"` (her name, shown on the power-on screen) and `"message"` (scrolls across the screen when idle).

The demo song (patterns A–D) expects the first 8 pads to be *hey, i, love, you, so, much, cutie, yay*. If you change those words, the demo plays your new words in those slots, which is fine and probably funny.
You can also design your own song and make it the default: edit `demoState()` in `app.js`.

> `hey.wav … yay.wav` are robot-voice placeholders. Replace them with your own voice. That's the whole point ♥

She can also record sounds herself: press **MIC**, then hold a pad. Those recordings stay saved on her phone.

## Putting it online

It has to be served over **https** for the mic to work, and it won't run by double-clicking `index.html` because `file://` blocks loading the sounds. Two easy options:

- **Netlify Drop**: drag the `love-box` folder onto https://app.netlify.com/drop and you get a link in seconds.
- **GitHub Pages**: push the folder to a repo, then go to Settings → Pages → Deploy from branch.

Tip: on her iPhone, open the link and use Share → *Add to Home Screen* so it opens full-screen like an app.

## Notes

- iPhone: if there's no sound, check the ring/silent switch (newer iOS ignores it).
- **share** creates a link containing the song (patterns, tempo, pitch). It doesn't include sounds recorded with MIC.
- Songs autosave in the browser.
