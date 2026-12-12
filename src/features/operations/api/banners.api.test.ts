import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../../shared/api/client";
import { graphqlRequest } from "../../../shared/api/graphql";
import { createTestQueryClient, renderHook, waitFor } from "../../../shared/testing/hookHarness";
import { useBanners, useCreateBanner, useUpdateBanner } from "./banners.api";

vi.mock("../../../shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../shared/api/client")>()),
  apiClient: { post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock("../../../shared/api/graphql", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../shared/api/graphql")>()),
  graphqlRequest: vi.fn(),
}));

const api = apiClient as unknown as { post: ReturnType<typeof vi.fn>; patch: ReturnType<typeof vi.fn> };
const gql = graphqlRequest as unknown as ReturnType<typeof vi.fn>;
const input = { title: "Banner", imageUrl: "https://cdn.example/banner.png", position: "courses" as const, order: 2 };

beforeEach(() => vi.clearAllMocks());

describe("banner editor data contract", () => {
  it("loads the fields needed to edit and preview the live banner", async () => {
    gql.mockResolvedValue({ adminBanners: [{ id: "b1", title: "Banner", placement: "courses",
      status: "ACTIVE", startAt: null, endAt: null, imageUrl: "https://cdn.example/banner.png",
      linkUrl: "/vi/courses", subtitle: "Pitch", ctaText: "Xem ngay",
      theme: "#123456", sortOrder: 2 }] });
    const hook = renderHook(() => useBanners(), createTestQueryClient());
    await waitFor(() => expect(hook.result.current.data?.items[0]).toMatchObject({
      imageUrl: "https://cdn.example/banner.png", linkUrl: "/vi/courses",
      subtitle: "Pitch", ctaText: "Xem ngay", theme: "#123456", order: 2,
    }));
    hook.unmount();
  });

  it("creates a scheduled banner that the scheduler can activate", async () => {
    api.post.mockResolvedValue({ data: { id: "b1" } });
    const hook = renderHook(() => useCreateBanner(), createTestQueryClient());
    await act(async () => { await hook.result.current.mutateAsync(input); });
    expect(api.post).toHaveBeenCalledWith("/banners", expect.objectContaining({
      status: "SCHEDULED", placement: "courses", sortOrder: 2, imageUrl: input.imageUrl,
    }));
    hook.unmount();
  });

  it("does not overwrite the active state when editing an existing banner", async () => {
    api.patch.mockResolvedValue({ data: { id: "b1" } });
    const hook = renderHook(() => useUpdateBanner(), createTestQueryClient());
    await act(async () => { await hook.result.current.mutateAsync({ id: "b1", ...input }); });
    expect(api.patch.mock.calls[0][1]).not.toHaveProperty("status");
    hook.unmount();
  });
});
