# Doctor Doom hand-gesture AR effect

A browser effect that tracks both hands on a webcam.
Open palms make glowing green portals. Two hands in an L shape make a frame, and the Doom video plays inside it.
The details are in `Doctor Doom Hand-Gesture AR Effect PRD and TRD.md`.

## Run it

    python3 -m http.server 8123
    open http://localhost:8123

The camera needs `localhost` or an HTTPS address, such as a Vercel deploy.
The page also needs internet access: the hand model and the tracking runtime load from a CDN at start.

## Use it

1. Press **Start camera**. Allow the camera.
2. Open a palm towards the camera. A portal appears on it.
3. Raise both hands in an L shape (thumb and index out, other fingers curled). A panel appears between them.
4. Move your hands to stretch, tilt and turn the panel.
5. Press **Record** or **Screenshot** to save a file.

**Settings:** mirror on or off, landmarks on or off, glow colour, and a different video file.

## How it works

| File | Job |
|---|---|
| `js/config.js` | All thresholds, colours and paths. Start tuning here. |
| `js/camera.js` | Camera capture and the Doom video element. |
| `js/tracking.js` | MediaPipe Hand Landmarker, 21 points per hand. |
| `js/gestures.js` | Open palm and L shape rules, the frame quad, and debounce. |
| `js/smoothing.js` | One Euro filter, so points do not jitter. |
| `js/panel-gl.js` | WebGL: camera as background, Doom video warped onto the hand quad. |
| `js/fx.js` | 2D glow: portal sigils, panel border, vignette. |
| `js/audio.js` | Summon sound, played when a portal opens. |
| `js/recorder.js` | Record and screenshot of the final canvas. |
| `js/app.js` | The main loop that ties these together. |

The portal is a woven mandala: a bright rim with a band of hairlines and small glyphs, concentric rings,
a twelve-point star lattice, octagon frames and a central pair of eyes.
It is drawn once per colour into an offscreen canvas and drawn as one image each frame, so two portals stay at 60 fps.
Size follows the palm; radius is set by `portal.sizeFactor` in `js/config.js`.

The panel is a four-corner quad. A homography maps the video onto it in the vertex shader, so the picture keeps its shape when the hands tilt.
The effects fade in over about 170 ms and fade out over about 125 ms.
A gesture must hold for 180 ms to start and be lost for 150 ms to stop.

## The video asset

`assets/doom/doom_loop_720p.mp4` is 2.5:1, 720p, muted, and loops without a jump.
See `assets/doom/README.md` for how it was cut and how to make another.

## Tuning the gestures

The top-left box shows the values behind each rule:

    Left  fingers 4 spread 0.99 idx 177deg thumb 172deg curl 0 L-angle 45deg  PALM -

- `fingers` must be 4 for a palm.
- `spread` must beat 0.95 for a palm.
- `idx` and `thumb` must be at least 140 and 118 for an L shape.
- `curl` must be 2 or more for an L shape.
- `L-angle` must be between 40 and 150 for an L shape.

Turn the box off in Settings. Change the limits in `js/config.js` under `gestures`.

## Sound

`assets/audio/doom-summon.mp3` plays once when the Doom panel opens, that is, when both hands are in the L shape.
The clip is 7.7 seconds, so a second summon within 0.8 seconds is skipped.
Browsers block audio until the user clicks, so the Start camera click unlocks it.
Turn it off with **Panel sound** in Settings.
The recording captures the canvas only, so the saved clip has no sound.

## Look

The page uses one dark theme and one accent green. Type is Geist and Geist Mono, served from `assets/fonts`.
Radii are fixed: panels 16 px, controls 10 px, inputs 8 px, pills fully round.
Animations stop under `prefers-reduced-motion`.

## Checks

    node test/gestures.test.mjs
    node test/real-hands.test.mjs

The first tests the palm rule, the L rule, the quad corners and the debounce.
The second uses landmarks recorded from real hand photos: two L hands, one open palm.
Neither uses a camera.

## Known limits

- Hand tracking needs fair light. A busy background or a dark room lowers accuracy.
- The first start takes a few seconds while the model downloads.
- Firefox records WebM only. Chrome and Edge record WebM too; both play fine on social sites after upload.
- The portal and the panel are looking good on a test canvas, but the live camera path has only been checked without hands. Test both gestures on a real webcam and tune `js/config.js` if a pose does not trigger.

## Copyright

The Doom footage belongs to Marvel and Disney. Use it for personal demos only.
