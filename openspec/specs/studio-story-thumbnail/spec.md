# studio-story-thumbnail Specification

## Purpose
TBD - created by archiving change studio-story-thumbnail. Update Purpose after archive.
## Requirements
### Requirement: Studio can choose a clip thumbnail
The Studio drawer SHALL offer a video frame picker and a local image picker on ready clips and show the recommended thumbnail dimensions.

#### Scenario: Preview and save
- **WHEN** the administrator selects a video frame or a suitable local image
- **THEN** Studio previews it and sends the image only after the administrator saves

#### Scenario: Frame unavailable
- **WHEN** a browser cannot read a video frame
- **THEN** Studio explains the failure and keeps the image picker available
