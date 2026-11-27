import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderComponent } from "../../../../shared/testing/hookHarness";
import { ForbiddenError } from "../../../../shared/api/client";
import { buildRosterCsv } from "./courseStudentRoster";

const mocks = vi.hoisted(() => ({ roster: vi.fn(), remove: vi.fn(), bulk: vi.fn() }));
vi.mock("../api/courses.api", () => ({ useCourseStudents: mocks.roster, useRemoveCourseStudent: mocks.remove }));
vi.mock("./bulkEnroll", () => ({ useBulkEnrollPanel: mocks.bulk }));
import { CourseStudentsTab } from "./CourseStudentsTab";

window.matchMedia ??= ((media: string) => ({ media, matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
const students = [{ userId: "s1", username: "one", email: "one@example.test" }, { userId: "s2", username: "two", email: "two@example.test" }];
let view: ReturnType<typeof renderComponent> | undefined;
afterEach(() => { view?.unmount(); vi.clearAllMocks(); });

describe("instructor read-only course roster", () => {
  it("reads only the requested course and never mounts mutation hooks or controls", () => {
    mocks.roster.mockReturnValue({ data: { totalStudents: 2, students }, refetch: vi.fn() });
    view = renderComponent(<CourseStudentsTab courseId="owned-course" readOnly />);
    expect(mocks.roster).toHaveBeenCalledWith("owned-course");
    expect(view.container.textContent).toContain("one@example.test");
    expect(view.container.textContent).toContain("Copy email (2)");
    expect(view.container.textContent).not.toMatch(/Thêm học viên|Xoá khỏi khoá/);
    expect(mocks.remove).not.toHaveBeenCalled(); expect(mocks.bulk).not.toHaveBeenCalled();
  });
  it("shows revoked access without contact data", () => {
    mocks.roster.mockReturnValue({ isError: true, error: new ForbiddenError(["course.manage"]), data: { students }, refetch: vi.fn() });
    view = renderComponent(<CourseStudentsTab courseId="other-course" readOnly />);
    expect(view.container.textContent).toContain("Không đủ quyền xem học viên của khoá này");
    expect(view.container.textContent).not.toContain("one@example.test");
  });
  it("disables exporting an empty course", () => {
    mocks.roster.mockReturnValue({ data: { totalStudents: 0, students: [] }, refetch: vi.fn() });
    view = renderComponent(<CourseStudentsTab courseId="empty" readOnly />);
    const buttons = [...view.container.querySelectorAll('button')].filter(b => /Copy email|Tải CSV/.test(b.textContent ?? ""));
    expect(buttons).toHaveLength(2); expect(buttons.every(b => b.disabled)).toBe(true);
  });
  it("copies only the searched student's address", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    mocks.roster.mockReturnValue({ data: { totalStudents: 2, students }, refetch: vi.fn() });
    view = renderComponent(<CourseStudentsTab courseId="owned" readOnly />);
    const input = view.container.querySelector('input')!;
    act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'two'); input.dispatchEvent(new Event('input', { bubbles: true })); });
    const button = [...view.container.querySelectorAll('button')].find(b => /Copy email/.test(b.textContent ?? ""))!;
    await act(async () => { button.click(); });
    expect(writeText).toHaveBeenCalledWith('two@example.test');
  });
});

describe("roster CSV", () => {
  it("preserves quotes and non-ASCII names with UTF-8 BOM", () => {
    expect(buildRosterCsv([{ userId: '1', username: 'Hải, "Khoa"', email: 'a@example.test' }]))
      .toBe('\uFEFF"Tên đăng nhập","Email"\r\n"Hải, ""Khoa""","a@example.test"');
  });
  it("keeps spreadsheet formula-like account fields literal", () => {
    const csv = buildRosterCsv([{ userId: '1', username: '=1+1', email: '+test@example.test' }]);
    expect(csv).toContain('"\'=1+1","\'+test@example.test"');
  });
});
