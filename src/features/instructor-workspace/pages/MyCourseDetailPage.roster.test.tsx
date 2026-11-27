import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { renderComponent } from "../../../shared/testing/hookHarness";

const { managed, roster } = vi.hoisted(() => ({ managed: vi.fn(), roster: vi.fn() }));
vi.mock("../../academic/courses/api/courses.api", () => ({ useManagedCourse: managed }));
vi.mock("../../academic/courses/components/CourseStudentsTab", () => ({ CourseStudentsTab: (p: unknown) => { roster(p); return <div>OWNER_ROSTER</div>; } }));
vi.mock("../../academic/courses/components/CourseInfoTab", () => ({ CourseInfoTab: () => <div>INFO</div> }));
vi.mock("../../academic/courses/components/PricingTab", () => ({ PricingTab: () => null }));
vi.mock("../../academic/lessons/components/LessonListTab", () => ({ LessonListTab: () => null }));
vi.mock("../../academic/lessons/components/CoursePreviewDefaultConfig", () => ({ CoursePreviewDefaultConfig: () => null }));
vi.mock("../../academic/challenge-bank/components/CourseChallengeBankTab", () => ({ CourseChallengeBankTab: () => null }));
import MyCourseDetailPage from "./MyCourseDetailPage";
window.matchMedia ??= ((media: string) => ({ media, matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
let view: ReturnType<typeof renderComponent> | undefined;
afterEach(() => { view?.unmount(); vi.clearAllMocks(); });
function mount(url: string) {
  view = renderComponent(<MemoryRouter initialEntries={[url]}><Routes><Route path="/instructor/courses/:courseId" element={<MyCourseDetailPage />} /></Routes></MemoryRouter>);
  return view.container;
}
describe("instructor course roster route", () => {
  it("opens its own read-only roster by direct tab link without global report permissions", () => {
    managed.mockReturnValue({ data: { id: 'owned', name: 'Owned course' }, refetch: vi.fn() });
    const el = mount('/instructor/courses/owned?tab=students');
    expect(el.textContent).toContain('OWNER_ROSTER');
    expect(roster).toHaveBeenCalledWith({ courseId: 'owned', readOnly: true });
    expect([...el.querySelectorAll('[role=tab]')].map(t => t.textContent)).toEqual(['Tổng quan','Học viên','Bài học','Giá & gói','Kho challenge','Học thử']);
  });
  it("does not mount contacts after failed managed-course authorization", () => {
    managed.mockReturnValue({ isError: true, error: new Error('Denied'), refetch: vi.fn() });
    expect(mount('/instructor/courses/not-owned?tab=students').textContent).toContain('Không thể tải khoá học');
    expect(roster).not.toHaveBeenCalled();
  });
  it("keeps unknown tab keys on the overview", () => {
    managed.mockReturnValue({ data: { id: 'owned', name: 'Owned course' }, refetch: vi.fn() });
    expect(mount('/instructor/courses/owned?tab=unknown').textContent).toContain('INFO');
    expect(roster).not.toHaveBeenCalled();
  });
});
