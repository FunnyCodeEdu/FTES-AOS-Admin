# Verification

- User requested integrating the student list directly into the instructor's course after their global-report route returned 403. This is the correction to the already authorized publication in the same session; no new global grants are added.
- Existing backend `CourseReportController.courseStudents` checks admin.course.manage OR courseReadApi.canManage for the requested course. Its owner/admin/outsider regression tests already passed in the backend's 4181-test verified release earlier today. No backend code/schema/account changes are needed.
- Admin 24 focused tests passed: instructor access, managed-course direct tab/denied course, no mutation hooks/controls, revoked access, empty exports, filtered clipboard, CSV literal escaping, existing admin roster helpers.
- Required `npm run build` passed (TypeScript project build + Vite). Initial test-only ForbiddenError constructor typing was corrected before the successful build. Strict OpenSpec validation passed.
- Actual local Admin app tested through Playwright with a mocked ordinary owner API and no global student-report permissions: desktop1440/mobile390, direct `?tab=students`, own-course request, search/copy/CSV filtered results, no enrollment mutations/management hooks, denied other course, 0 JS page errors. This is a UI fixture, not a real production owner login. Browser closed, OS clipboard untouched.
- Local evidence: private task folder `instructor-course-students-20261127/local-verification.json` and desktop/mobile PNGs. Helper initially used an exact accessible button name that excluded its icon; corrected selector passed without a product change.
- Release/live bundle verification pending. Existing cross-course report permission restrictions remain intentional.
