## ADDED Requirements

### Requirement: Roster inside managed instructor course
The instructor course workspace SHALL expose a Học viên tab after successful managed-course authorization without requiring global student-report permissions.

#### Scenario: Owner without cross-course report privileges
- **WHEN** an owner opens their managed course and selects Học viên
- **THEN** the tab requests only that course's existing owner-authorized roster endpoint
- **AND** it SHALL NOT request the cross-course student-email report

### Requirement: No enrollment management in instructor report
The instructor roster SHALL render a read-only view without mounting enrollment mutation controls or management hooks.

#### Scenario: Manager can read but not edit through this tab
- **WHEN** a caller with course management privileges opens the instructor roster
- **THEN** no add/remove enrollment controls or dialogs are rendered
- **AND** the existing administrator management view remains unchanged

### Requirement: Filtered contact export
The roster SHALL search username/email locally and copy or download only the filtered results without putting contacts in URLs or logs.

#### Scenario: Export filtered students
- **WHEN** the user searches for one student and exports
- **THEN** only matching students are included
- **AND** CSV values SHALL preserve quotes and remain literal spreadsheet text

### Requirement: Honest authorization and loading states
The roster SHALL display loading, empty and failure states and SHALL support direct tab links on desktop and mobile.

#### Scenario: Permission revoked
- **WHEN** the roster API returns 403
- **THEN** a permission message replaces the contact list

#### Scenario: Unauthorized course
- **WHEN** managed-course authorization fails
- **THEN** no roster tab or roster API request is mounted

#### Scenario: Direct tab link
- **WHEN** an authorized user opens a course URL with tab=students
- **THEN** the Học viên tab is selected
