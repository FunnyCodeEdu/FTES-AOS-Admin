import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { createTestQueryClient, renderHook } from "../../../../shared/testing/hookHarness";
import { ordersKeys } from "../../orders/api/orders.keys";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("../../../../shared/api/client", () => ({ apiClient: api }));
import { useCollectInstallment } from "./installments.api";

describe("manual installment collection", () => {
  it("submits a specific step/amount/receipt and refreshes debt plus the real order cache", async () => {
    api.post.mockResolvedValue({ data: { id: "plan", paidPercent: 40 } });
    const client = createTestQueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries").mockResolvedValue(undefined);
    const hook = renderHook(() => useCollectInstallment(), client);
    await act(async () => {
      await hook.result.current.mutateAsync({ id: "plan", step: 1, amount: 200000, receiptId: "receipt", reference: "Bank receipt" });
    });
    expect(api.post).toHaveBeenCalledWith("/installments/plan/collect", { step: 1, amount: 200000, receiptId: "receipt", reference: "Bank receipt" });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["installment-debts"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ordersKeys.all });
    hook.unmount();client.clear();
  });
});
