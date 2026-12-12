import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../../../shared/api/client";
import { ordersKeys } from "../../orders/api/orders.keys";

export interface InstallmentStep { number: number; amount: number; orderId: string | null; paidAt: string | null; dueAt: string | null }
export interface InstallmentPlan {
  id: string; userId: string; courseId: string; courseTitle: string; phone: string;
  state: string; totalAmount: number; paidAmount: number; remainingAmount: number;
  paidPercent: number; allowedPercent: number; overdue: boolean; nextDueAt: string | null;
  steps: InstallmentStep[];
}
export interface Debt { plan: InstallmentPlan; email: string | null }
export interface DebtPage { items: Debt[]; total: number; page: number; size: number }
export interface DebtParams { page: number; size: number; search?: string; overdueOnly: boolean }
export interface Collection { id: string; step: number; amount: number; receiptId: string; reference: string }

export const useInstallmentDebts = (params: DebtParams) => useQuery({
  queryKey: ["installment-debts", params],
  queryFn: async () => (await apiClient.get<DebtPage>("/installments", { params })).data,
});
export const useCollectInstallment = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: Collection) => (await apiClient.post<InstallmentPlan>(`/installments/${encodeURIComponent(id)}/collect`, body)).data,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["installment-debts"] });
      await client.invalidateQueries({ queryKey: ordersKeys.all });
    },
  });
};
