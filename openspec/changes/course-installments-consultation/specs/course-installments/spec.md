## ADDED Requirements

### Requirement: Exact schedule and payments
The system SHALL snapshot server-side tuition and split it into integer VND 40%, 30%, and the remainder without interest, with deadlines 14 and 28 days after the successful deposit.
#### Scenario: Odd tuition
- **WHEN** tuition is not divisible by ten
- **THEN** all three installments SHALL sum exactly to tuition without early access before settlement.

### Requirement: Server-side content enforcement
The system SHALL unlock only the first 40%, 70%, or 100% of eligible ordered lessons after settlement and suspend paid access for overdue plans, including direct media, documents, quiz, assignment and AI requests after cache reads.
#### Scenario: Direct URL and stale cache
- **WHEN** a deposit buyer requests a later lesson or a due date passes
- **THEN** the backend SHALL reject access regardless of client UI or cached full-course entitlement.

### Requirement: Collection authorization and idempotency
The system SHALL restrict manual collection to commerce managers and require the exact next step, amount and unique receipt, with audit records and serialized concurrency.
#### Scenario: Double confirmation
- **WHEN** two requests confirm the same step
- **THEN** only one payment SHALL be recorded and no later step SHALL be marked paid.

### Requirement: Private debt reporting
The system SHALL provide owner-only installment data and commerce-read-only paginated debt reporting including phone, course, paid, outstanding and due date, with no write rights for read-only reviewers.
#### Scenario: Unauthorized user
- **WHEN** another student requests a plan or a viewer attempts collection
- **THEN** access SHALL be denied.

### Requirement: Course-context consultation
The system SHALL automatically open a dismissible consultation chat on a valid course detail page with the greeting “Bạn cần mình tư vấn gì hông nè?” and context from that course, without repeated prompts on rerender or claims of a message sent to staff before submission.
#### Scenario: Navigate or dismiss
- **WHEN** a visitor dismisses the chat and rerenders the same course
- **THEN** it SHALL remain dismissed for that visit and cleanup SHALL cancel deferred opening after navigation.
