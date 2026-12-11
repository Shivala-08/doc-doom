# Doctor Doom Hand-Gesture AR Effect: PRD and TRD

A webcam effect that tracks both hands live. Open palms spawn glowing green portals, and a two-hand "frame" gesture summons a glowing panel that plays a Doctor Doom video.

## Part 1: Product Requirements (PRD)

### 1. Overview

A real-time augmented-reality effect that runs on a normal webcam. The user performs hand gestures and sees glowing green graphics anchored to their hands, in the style of the Doctor Strange and Doctor Doom clips going around for Avengers: Doomsday week. The effect should feel like casting a spell: it responds instantly, follows the hands smoothly, and looks good on camera.

### 2. Goals

- Reproduce the two effects seen in the reference clip: palm portals and the frame-gesture video panel.
- Run live in the browser at a smooth frame rate on an average laptop.
- Let the user record or screenshot the result to post.
- Be easy to swap the video, so any Doom clip can be dropped in.

### 3. Non-goals

- No mobile-native app in v1.
- No face tracking or full-body tracking.
- No server-side processing or user accounts.
- No commercial distribution of Marvel-owned footage.

### 4. Target user

A student or creator who wants a quick, shareable AR clip for social media, using only a laptop and webcam.

### 5. Features

**F1: Palm portals.** When an open palm faces the camera, a glowing green circular sigil appears on it. It follows the palm, scales with hand size (closer means bigger), and rotates slowly. Each hand gets its own portal. It fades out when the palm closes or leaves the frame.

**F2: Frame gesture and video panel.** When both hands make the L shape (thumb and index finger extended, other fingers curled) and face each other, a glowing rectangular panel appears between them. Its four corners are tied to the thumb and index tips of the two hands, so moving the hands stretches, tilts and rotates the panel. This matches the reference frames.

**F3: Video inside the panel.** The panel plays the Doctor Doom video, muted and looping, warped to fit the panel's shape.

**F4: Glow styling.** Neon green outline, soft outer glow, slight edge flicker and a short fade-in and fade-out so effects never pop on or off abruptly.

**F5: Capture.** A button to take a screenshot or record a short clip of the camera feed with the effects included.

**F6: Settings (nice to have).** Choose the video file, toggle the mirror view, change the glow colour.

### 6. User stories

- As a user, I open the page, allow camera access, and immediately see myself with a short on-screen hint about the gestures.
- As a user, I raise my palms and portals appear on both hands.
- As a user, I make the frame gesture and the Doom video appears between my hands.
- As a user, I lower my hands and the effects fade away cleanly.
- As a user, I press record, perform the gestures, and download the clip.

### 7. Success metrics

- Effects visibly follow the hands with under 100 ms perceived lag.
- At least 24 fps on a mid-range laptop, with 30 fps as the target.
- The frame gesture is recognised correctly at least 9 out of 10 tries in normal indoor light.
- Fewer than 1 false trigger per minute of idle webcam use.

### 8. Constraints and risks

- **Copyright:** Doctor Doom footage belongs to Marvel and Disney. Fine for personal learning and demos, but risky for monetised posts. Prefer self-generated AI footage.
- **Lighting and background:** poor light or a busy background can reduce tracking accuracy.
- **Hand overlap and fast motion:** can cause jitter or lost tracking, so smoothing is needed.
- **Camera permission:** browsers need HTTPS or localhost to allow webcam access.

### 9. Milestones

1. Webcam feed and hand tracking visible (landmark dots).
2. Palm portal on one hand, then two.
3. Frame gesture detection working, with a plain coloured panel.
4. Video warped into the panel.
5. Glow, animation and polish.
6. Record and screenshot.
7. Deploy and test on other laptops.

---

## Part 2: Technical Requirements (TRD)

### 1. Recommended stack

- **Platform:** a browser web app (works on any laptop, easy to share via a link, matches your earlier Vercel projects).
- **Hand tracking:** MediaPipe Hand Landmarker (web version). It gives 21 landmarks per hand, for up to 2 hands, in real time.
- **Rendering:** HTML canvas 2D for the portals and glow, plus WebGL (or Three.js) for warping the video onto a four-corner quad. A 2D canvas alone cannot do a proper perspective warp of video.
- **Video:** a standard HTML video element used as a texture source.
- **Recording:** the browser MediaRecorder API on the composited canvas stream.
- **Hosting:** static hosting such as Vercel.

**Alternative:** Python with OpenCV and MediaPipe on desktop. Easier for a quick prototype, but harder to share and to record the polished glow. Choose it only if you want a desktop-only demo.

### 2. System architecture

1. Camera capture feeds a mirrored video element.
2. Each frame goes to the hand landmark model.
3. The result (landmarks for 0 to 2 hands, with left and right labels) goes to the gesture engine.
4. The gesture engine outputs a state: none, palm portals, or frame mode, plus anchor points.
5. A smoothing layer stabilises the anchor points.
6. The renderer draws the camera frame, then the effects on top.
7. The compositor sends the final canvas to the screen and, optionally, the recorder.

### 3. Gesture detection (rules, not code)

- **Open palm:** all five fingertips are farther from the wrist than their middle joints, the palm faces the camera, and the fingers are spread. Palm centre is the average of the wrist and the four finger base joints.
- **L shape:** thumb and index finger are extended and roughly perpendicular (angle about 60 to 120 degrees), while middle, ring and pinky are curled.
- **Frame mode:** two hands are both in L shape at the same time. The corners come from the thumb tip and index tip of each hand, in a fixed order so the panel never flips.
- **Debounce:** a gesture must hold for about 150 to 200 ms before it triggers, and must be lost for about 150 ms before it ends. This stops flicker.
- **Priority:** frame mode overrides palm portals when both could match.

### 4. Geometry and mapping

- **Portal size:** proportional to the distance from the wrist to the middle finger base, so it scales with how close the hand is.
- **Portal position:** at the palm centre.
- **Portal rotation:** slow constant spin, plus a small tilt from the hand's orientation.
- **Panel:** a four-point quad from the four tips. A perspective (homography) transform maps the video rectangle onto this quad.
- **Aspect handling:** the source video is cropped or letterboxed so it does not look squashed when the hands are at a typical distance. The reference panel looks about 2.5:1, a wide cinematic crop.

### 5. Smoothing

- Apply a One Euro filter (preferred) or exponential moving average to every landmark and corner point.
- Low smoothing at fast motion for responsiveness, higher smoothing at rest to remove jitter.
- If tracking is lost for a few frames, hold the last position briefly, then fade out.

### 6. Visual effects spec

- **Colour:** neon green, roughly lime-yellow-green for the rim and a darker green for the glow.
- **Glow:** layered blurred outlines (inner sharp line, mid glow, wide soft halo).
- **Portals:** concentric rings, tick marks around the edge, a central geometric symbol, and slow counter-rotating rings.
- **Panel:** thick glowing border, slight inner vignette, subtle scanline or shimmer.
- **Transitions:** about 200 ms scale-and-fade in, about 200 ms fade out.

### 7. Asset requirements

- **Doom video:** MP4 (H.264), muted, loopable, 720p is enough, 5 to 10 seconds, wide framing with the character centred, so it survives cropping. A green-toned or dark-green look matches the glow.
- **Portal artwork:** drawn procedurally, or a transparent PNG or SVG sigil if you prefer a fixed design.
- **Optional sound:** a short whoosh on summon, played only after a user click because browsers block autoplay audio.

### 8. Performance targets

- 30 fps at 720p input on a mid-range laptop.
- Run the model on the GPU delegate when available.
- Keep the camera at 640x480 or 1280x720, with the model input kept small.
- Draw only what is needed each frame, and reuse the video texture.
- Target end-to-end latency under 100 ms.

### 9. Suggested project structure

- Entry page with the camera permission screen and a how-to overlay.
- Camera module.
- Tracking module (model loading and results).
- Gesture module (palm and frame rules, debounce).
- Smoothing module.
- Renderer module (portals, panel, glow).
- Recorder module.
- Assets folder for videos and images.
- Config file for thresholds, colours and the video path, so you can tune without touching logic.

### 10. Testing plan

- **Lighting:** bright, dim and backlit rooms.
- **Backgrounds:** plain wall versus cluttered.
- **Gestures:** 20 attempts each of palm and frame gestures, counting hits and false triggers.
- **Edge cases:** hands crossing, one hand leaving the frame, fast movement, sleeves and rings, left versus right hand.
- **Devices:** at least two different laptops and browsers (Chrome and Edge first).
- **Recording:** the exported clip plays correctly and includes the effects.

### 11. Deployment

- Static build deployed to Vercel (HTTPS, so the webcam works).
- No backend and no stored video, since everything runs locally in the browser.
- Camera frames never leave the device, which should be stated in a short privacy note on the page.

### 12. Open questions to decide

- Browser web app versus Python desktop prototype.
- Which Doom video source to use (see the sourcing options in the chat).
- Whether to add sound.
- Portal design: fully procedural or a fixed artwork file.
