import { act, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestQueryClient, renderHook, waitFor } from "../../../../shared/testing/hookHarness";
import type { StudentEmailQuery } from "../types";
const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("../../../../shared/api/client", () => ({ coreClient: { get } }));
import { useStudentEmails, useStudentReportOptions } from "./studentEmails.api";
const mounted: Array<{ unmount: () => void }> = [];
const clients: ReturnType<typeof createTestQueryClient>[] = [];
function client() { const c = createTestQueryClient(); clients.push(c); return c; }
beforeEach(() => get.mockReset());
afterEach(() => { mounted.splice(0).forEach(h => h.unmount()); clients.splice(0).forEach(c => c.clear()); });

describe("read-only student report transport", () => {
  it("loads minimal picker data without calling general course management APIs", async () => {
    get.mockResolvedValue({ data: { courses: [{ id: "swe", title: "SWE202c", packages: [{ id: "zoom", name: "Zoom" }] }] } });
    const h = renderHook(useStudentReportOptions, client()); mounted.push(h);
    await waitFor(() => expect(h.result.current.isSuccess).toBe(true));
    expect(get).toHaveBeenCalledWith("/admin/analytics/market-insights/students/options");
    expect(get).toHaveBeenCalledTimes(1);
    expect(h.result.current.data?.courses[0].packages[0].id).toBe("zoom");
  });
  it("does not fetch a full contact list before the user applies filters", () => {
    const h = renderHook(() => useStudentEmails({}, false), client()); mounted.push(h);
    expect(get).not.toHaveBeenCalled();
  });
  it("sends package/course arrays with Spring-compatible serialization and exact date boundaries", async () => {
    get.mockResolvedValue({ data: { rows: [], totalRows: 0, distinctEmails: 0, truncated: false } });
    const q = { courseIds: ["swe"], packageIds: ["zoom"], status: "ACTIVE" as const,
      from: "2026-09-14T17:00:00.000Z", to: "2026-10-01T17:00:00.000Z" };
    const h = renderHook(() => useStudentEmails(q, true), client()); mounted.push(h);
    await waitFor(() => expect(h.result.current.isSuccess).toBe(true));
    expect(get).toHaveBeenCalledWith("/admin/analytics/market-insights/students", {
      params: q, paramsSerializer: { indexes: null },
    });
  });
  it("omits empty filters and ALL rather than binding empty server-side IN clauses", async () => {
    get.mockResolvedValue({ data: { rows: [], totalRows: 0, distinctEmails: 0, truncated: false } });
    const h = renderHook(() => useStudentEmails({ courseIds: [], packageIds: [], status: "ALL" }, true), client()); mounted.push(h);
    await waitFor(() => expect(h.result.current.isSuccess).toBe(true));
    expect(get.mock.calls[0][1].params).toEqual({ courseIds: undefined, packageIds: undefined, status: undefined, from: undefined, to: undefined });
  });
  it("does not expose previous package emails while the new package query is pending", async () => {
    get.mockResolvedValueOnce({ data: { rows: [{ email: "zoom@example.test" }], totalRows: 1, distinctEmails: 1, truncated: false } });
    get.mockImplementationOnce(() => new Promise(() => undefined));
    const h = renderHook(() => {
      const [q, setQ] = useState<StudentEmailQuery>({ packageIds: ["zoom"] });
      return { query: useStudentEmails(q, true), setQ };
    }, client()); mounted.push(h);
    await waitFor(() => expect(h.result.current.query.data?.rows[0].email).toBe("zoom@example.test"));
    act(() => h.result.current.setQ({ packageIds: ["record"] }));
    expect(h.result.current.query.data).toBeUndefined();
    expect(h.result.current.query.isLoading).toBe(true);
  });
});
