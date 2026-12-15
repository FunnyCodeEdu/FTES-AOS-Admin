# community-class-swaps Specification

## Purpose
Giúp sinh viên FPT đăng nhu cầu đổi lớp và tìm bạn đổi chéo trong Cộng đồng.
## Requirements
### Requirement: Browse and filter swap listings
The system SHALL provide a public Community entry for open swap listings and scope filters.

#### Scenario: Filter public listings
- **WHEN** a visitor filters by campus, term or subject
- **THEN** the server returns only open, unexpired matching listings with no author identifier.

### Requirement: Register a swap
The system SHALL allow authenticated students to register a free swap with a valid campus, term, subject and two distinct class codes.

#### Scenario: Submit a valid request
- **WHEN** a student submits a valid request with no active listing for that scope
- **THEN** the system creates one listing with a 14-day lifetime.

### Requirement: Match reciprocal class requests
The system SHALL match requests from distinct students with inverse class codes in the same campus, term and subject.

#### Scenario: Contact the matched student
- **WHEN** an authenticated owner selects a live reciprocal match
- **THEN** the system allows opening the FTES direct conversation with that student.

### Requirement: Close or moderate listings
The system SHALL remove closed, expired and hidden listings from public results and reciprocal matching.

#### Scenario: Hide a listing
- **WHEN** a moderator with the class-swap moderation permission hides a listing and supplies a reason
- **THEN** the system hides the listing and records the moderation action.
