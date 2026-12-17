## ADDED Requirements

### Requirement: Upload a Blog cover image from the editor

The Blog editor SHALL let users with existing Blog management access upload a cover image from the article form and preview its returned URL. The cover field SHALL continue accepting existing manual URLs.

#### Scenario: Choose and upload a new cover

- **WHEN** an editor picks a supported image from their device
- **THEN** the editor uploads the file using the Blog media endpoint and previews the returned image
- **AND** a later save or publish uses the returned URL as the cover.

#### Scenario: The selected upload is invalid or fails

- **WHEN** the file is unsupported or the upload fails
- **THEN** the editor reports the problem and retains the previous cover URL.

### Requirement: Retain the slug chosen by a Blog editor

The Blog editor SHALL preserve a custom slug when the title changes and send it to the save API. An unedited automatic slug SHALL continue using the server default.

#### Scenario: Save a custom slug from the editor

- **WHEN** an editor enters a valid custom slug and saves a new or existing article
- **THEN** the request carries the entered slug and the saved editor shows the slug returned by the server.

#### Scenario: Edit a published slug

- **WHEN** the editor displays a published article
- **THEN** it informs the editor that changing the slug changes the public article URL.
