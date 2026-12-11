# Doom panel video asset

`doom_loop_720p.mp4` is the video that plays inside the hand-frame panel (F3).

## Spec

| Item | Value |
|---|---|
| Source | https://youtu.be/KyeoQhboi_A (1920x1080, 60 fps, 78 s) |
| Segment used | 8.0 s to 16.5 s of the source |
| Crop | 1280x512 at x=320, y=284. Exact 2.5:1, centred on Doom. |
| Output | 1280x512 (2.5:1), 30 fps, 17.000 s, H.264 High, yuv420p |
| Audio | None |
| Size | about 3.6 MB |
| Loop | Forward 8.5 s, then the same frames in reverse. The last frame equals the first frame, so the loop point is invisible. |

## Why this segment

The trailer has only one long stable shot: the throne room, 0 s to about 17.5 s.
The camera holds and Doom stays on the centre line, so a 2.5:1 crop never cuts him.
Other Doom shots are short close-ups or fast motion that leave the centre band.

The push-in is slow, so forward-then-reverse reads as a gentle in-and-out breath and hides the loop.

## Regenerate

    cd assets/source
    ffmpeg -y -ss 8 -t 8.5 -i doom_source.mp4 -an \
      -filter_complex "[0:v]fps=30,crop=1280:512:320:284,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1:a=0[v]" \
      -map "[v]" -c:v libx264 -profile:v high -preset slow -crf 19 \
      -pix_fmt yuv420p -movflags +faststart -g 60 ../doom/doom_loop_720p.mp4

Zoom: the crop is 1280 wide, so each source pixel maps to one output pixel. This is 1.5x
against the old 1920-wide crop, and it stays fully sharp. A tighter crop needs upscaling.
At 2.5x the gown and the steps already look soft.

## Copyright

The footage belongs to Marvel and Disney. It is fine for a personal demo.
Do not monetise it or post it commercially.
