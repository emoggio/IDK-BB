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

1. **Record:** keep a finger on **mic**, press and hold a pad with another finger, and say the word. Let go, listen, and type the label for the pad. (Or tap **mic** once to keep it on, then just hold pads.)
2. **Relabel only:** with mic on, quick-tap a pad.
3. **Publish:** tap the **share** button (top right) and choose **publish to everyone**. It saves your recordings, the pad labels, the song on screen, her name and the screen message into this repo as one commit. Everyone gets them about a minute later.

The first time, publish asks for a GitHub key. Create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new) with:
- Repository access: **only** `emoggio/IDK-BB`
- Permissions: **Contents: Read and write** (nothing else)

The key is stored only on the phone you paste it into. Don't publish from her phone; she doesn't need a key to use the box.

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
