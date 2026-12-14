# editorial-upload-and-unified-golden-board Specification

## Purpose
TBD - created by archiving change editorial-upload-and-unified-golden-board. Update Purpose after archive.
## Requirements
### Requirement: Community advertisement image upload

An authorized editor SHALL be able to upload a supported new banner image and review it before saving the advertisement.

#### Scenario: Editor selects an image

- **WHEN** an editor uploads a valid PNG, JPEG or WebP banner
- **THEN** the form SHALL show its preview and apply the image when the editor saves.

### Requirement: Unified Golden Board priority

The public Golden Board SHALL read one ordered list of all enabled entries. Admin editors SHALL manage entries and priority on one screen.

#### Scenario: An editor changes a display position

- **WHEN** an editor assigns a display position already occupied by another entry
- **THEN** the edited entry SHALL appear at the requested position and the intervening entries SHALL shift.
