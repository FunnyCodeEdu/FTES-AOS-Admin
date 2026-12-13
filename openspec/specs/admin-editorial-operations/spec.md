# admin-editorial-operations Specification

## Purpose
TBD - created by archiving change admin-editorial-operations. Update Purpose after archive.
## Requirements
### Requirement: Studio title editor
An authorized Studio user SHALL be able to rename a clip from the list or its details.

#### Scenario: Rename a ready clip
- **WHEN** an editor saves a nonblank title
- **THEN** the list and detail reflect the new title and video and publishing controls remain available

### Requirement: Golden Board student picker
The entry form SHALL offer bounded lookup by public profile name or username and submit the selected ID to the existing term workflow.

#### Scenario: Add by username
- **WHEN** an editor chooses a matched account
- **THEN** the API receives the account ID and existing name override and duplicate rules remain in force

### Requirement: Community advertisement editor
The Quảng cáo screen SHALL edit the active COMMUNITY_RAIL advertisement under advertisement.manage.

#### Scenario: Submit the Community creative
- **WHEN** an editor saves the banner image, title, destination, or CTA
- **THEN** the write targets the same selected record read by the Community rail

### Requirement: Errors preserve edits
Studio and advertisement forms SHALL keep edits visible for retry when the server returns an error.

#### Scenario: Write fails
- **WHEN** the backend rejects the update
- **THEN** the editor remains open and shows an error
