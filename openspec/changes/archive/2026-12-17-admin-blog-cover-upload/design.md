## Context

The Blog media endpoint already accepts PNG, JPEG, WebP and GIF files up to 10 MB and returns a secure storage URL.

## Decisions

Reuse the Blog upload mutation. Apply the returned URL to the cover field only after a successful upload. Keep URL entry available for existing posts. Pause save and publish while the cover upload is active.

The form submits a custom slug only when the editor overrides the automatic value or changes the stored value. Edits submit the loaded article version if available.
