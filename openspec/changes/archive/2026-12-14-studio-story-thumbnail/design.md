## Context
The Studio drawer already plays rendered clips and displays their saved poster.

## Goals / Non-Goals
- Let the administrator select the current video frame or a JPEG/PNG from their device.
- Show 1280 × 720 in the interface and preview the candidate before saving.

## Decisions
- Fetch the private clip bytes on demand from the Studio frame endpoint and use a separate local object-URL player. Normal clip playback continues using the original player.
- Capture a centered 16:9 image. Preserve the ratio of the uploaded custom image and recommend 16:9.
- Keep previews local until the administrator saves. Invalidate the Studio cache when the upload succeeds.

## Risks / Trade-offs
- Loading the frame picker takes one additional read of the clip. The image picker remains usable if the frame source is unavailable.
