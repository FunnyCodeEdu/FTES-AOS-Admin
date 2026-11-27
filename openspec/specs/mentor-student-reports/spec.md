# mentor-student-reports Specification

## Purpose
TBD - created by archiving change mentor-student-reports. Update Purpose after archive.
## Requirements
### Requirement: Restricted student report access
The system SHALL allow an authenticated report-only mentor to read student registrations without granting course or user management permissions.
#### Scenario: Mentor opens student report
- **WHEN** a valid mentor session requests the student report or filter options
- **THEN** the system returns only report data and declares the student-view permission
#### Scenario: Unprivileged caller
- **WHEN** an anonymous or ordinary student requests the report
- **THEN** access is denied before reading student data

### Requirement: Exact read-only isolation
The system SHALL deny report-session mutations and arbitrary management paths.
#### Scenario: Mentor attempts a write
- **WHEN** the mentor sends POST, PUT, PATCH or DELETE to a student report endpoint
- **THEN** the request is rejected and no mutation occurs
#### Scenario: Mentor follows an editor URL
- **WHEN** a report-only mentor navigates to users or course editors
- **THEN** the client redirects to the report and the server does not authorize management APIs

### Requirement: Package-specific email filtering
The system SHALL filter emails by course, package, status and join-date range, preserving direct-enrollment semantics.
#### Scenario: Package selected
- **WHEN** a package is selected and filtering is requested
- **THEN** only matching package-purchase rows are returned, excluding direct enrollments
- **AND** duplicate email recipients are deduplicated for copying
#### Scenario: Course selection changes
- **WHEN** the course filter changes
- **THEN** stale package selections are cleared

### Requirement: Honest loading and export states
The system SHALL display explicit loading, failure, empty and truncation states and SHALL NOT display a previous query as a new completed result.
#### Scenario: Filter query is pending
- **WHEN** a new filter query is loading
- **THEN** previous results are not offered as the new email list
#### Scenario: Export exceeds limit
- **WHEN** the report is truncated
- **THEN** a visible warning indicates that the exported rows are incomplete

