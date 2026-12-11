# Doom Hands: Gesture AR Effect

![Doom Hands](assets/banner.svg)

Hand-tracking AR in the browser. Open palms grow green portal sigils. Two hands in an L shape summon a Doctor Doom video panel that follows your fingers.

No build step, no backend, no account.

**Live demo:** <https://dr-doom-six.vercel.app> (allow camera access)

## Gestures

| Gesture | How | Result |
|---|---|---|
| Palm portal | Open palm facing the camera | A glowing sigil on the hand |
| Doom panel | Both hands in an L shape, thumbs and index fingers facing each other | The video panel between the hands |

The panel is a four-corner quad. Move, tilt or turn your hands and the video warps with them.

## How it works

Webcam -> MediaPipe Hand Landmarker -> gesture rules -> One Euro smoothing -> WebGL video and canvas glow.

- The camera fills the frame.
- The hand model returns 21 points per hand.
- The gesture rules turn points into palm or frame state, with a 180 ms hold before a gesture starts.
- Smoothed points drive the panel corners.
- A homography maps the video onto the quad, so the picture keeps its shape.
- The sigils and the panel border are drawn in 2D on top.

![Portal sigil and Doom panel](assets/preview.png)

*Both effects drawn by the app. No camera behind this shot.*

Full product and technical notes: [Doctor Doom Hand-Gesture AR Effect PRD and TRD.md](Doctor%20Doom%20Hand-Gesture%20AR%20Effect%20PRD%20and%20TRD.md).

## Getting started

Prerequisites:

- Chrome or Edge with a webcam.
- Python 3 for a local static server.
- Internet at start. The hand model and the tracking runtime load from a CDN.

Run it:

    python3 -m http.server 8123
    open http://localhost:8123

Click **Start camera** and allow the camera. The first start takes a few seconds while the model downloads.

The browser needs `localhost` or HTTPS to allow the camera. A static host such as Vercel works as is.

Controls:

- **Record** saves a WebM clip of the canvas. **Screenshot** saves a PNG.
- **Settings** has mirror, landmarks, debug values, panel sound, glow colour and the video file.

## Using your own video

Replace `assets/doom/doom_loop_720p.mp4`.

- 2.5:1 crop, for example 1280x512. The panel maps the video to the hand frame with no letterbox, so a 16:9 file looks squeezed.
- H.264 MP4. That plays most reliably in a browser.
- Muted and loopy. A forward-then-reverse cut removes the jump at the loop point.
- Keep the subject centred, because the panel crops hard at the edges.
- 5 to 20 seconds is enough.

`assets/doom/README.md` has the exact ffmpeg command used for the included clip.

Sound: `assets/audio/doom-summon.mp3` plays when the panel opens. Turn it off in Settings. Recordings have no audio, because the recorder captures the canvas only.

## Project structure

    index.html            page shell, import map
    css/styles.css        theme, layout, components
    js/app.js             main loop, wiring, controls
    js/config.js          thresholds, colours, paths
    js/camera.js          camera and video loading
    js/tracking.js        MediaPipe hand landmarker
    js/gestures.js        palm rule, L rule, quad, debounce
    js/smoothing.js       One Euro filter
    js/panel-gl.js        WebGL background and panel warp
    js/fx.js              portal sigils, panel border, vignette
    js/audio.js           summon sound
    js/recorder.js        record and screenshot
    assets/doom/          panel video and cut notes
    assets/audio/         summon sound
    assets/fonts/         Geist and Geist Mono
    test/                 gesture tests, recorded hand landmarks

## Troubleshooting

- **No hands detected.** Use one hand, in good light, about an arm's length from the camera. Keep the whole hand in frame.
- **The portal flickers.** Turn on **Show debug values**. The box shows the numbers behind each rule. Limits are in `js/config.js`.
- **The panel does not appear.** Both hands must be in the L shape at the same time, with at least 8% of the frame width between them.
- **The camera does not start.** The page must run on `localhost` or HTTPS. Check the browser camera permission.
- **The model fails to load.** The CDN is blocked. Check the network and reload.
- **Black frame on another machine.** The browser may lack a usable WebGL context. Try current Chrome.

Tests:

    node test/gestures.test.mjs
    node test/real-hands.test.mjs

## Privacy

The camera runs in the page. Frames never leave the device. There is no server, no storage and no analytics.

## Disclaimer

Fan-made, educational demo. Doctor Doom and related marks belong to Marvel and Disney. This project is not affiliated with them.

This repo does include Marvel-derived media: a short cropped clip from a public trailer (`assets/doom/doom_loop_720p.mp4`) and a voice clip (`assets/audio/doom-summon.mp3`). Both are here to make the demo work. Replace or remove them before any public or commercial use.

## Credits and license

- Hand tracking: [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) by Google.
- Type: Geist and Geist Mono by Vercel, SIL Open Font License 1.1.
- Code: MIT. See [LICENSE](LICENSE).
