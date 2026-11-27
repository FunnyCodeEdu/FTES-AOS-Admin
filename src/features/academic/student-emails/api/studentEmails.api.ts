import { useQuery } from "@tanstack/react-query";
import { coreClient } from "../../../../shared/api/client";
import type { StudentEmailExport, StudentEmailQuery, StudentReportOptions } from "../types";

/**
 * Dedicated read-only report endpoints support both report-only mentors and ordinary course admins.
 *
 * `coreClient` uses /api/v1; the report URL is explicitly scoped to the reviewer allowlist.
 */

export const studentEmailKeys = {
  all: ["admin", "student-emails"] as const,
  list: (q: StudentEmailQuery) => [...studentEmailKeys.all, q] as const,
};

const REPORT_URL = "/admin/analytics/market-insights/students";

export function useStudentReportOptions() {
  return useQuery<StudentReportOptions, Error>({
    queryKey: [...studentEmailKeys.all, "options"],
    queryFn: () => coreClient.get(REPORT_URL + "/options").then((r) => r.data as StudentReportOptions),
    staleTime: 60_000,
    retry: false,
  });
}

/** `enabled=false` để trang chỉ gọi khi người dùng bấm Lọc — tránh kéo cả chục nghìn dòng lúc mở màn. */
export function useStudentEmails(query: StudentEmailQuery, enabled: boolean) {
  return useQuery<StudentEmailExport, Error>({
    queryKey: studentEmailKeys.list(query),
    enabled,
    retry: false,
    queryFn: () =>
      coreClient
        .get(REPORT_URL, {
          params: {
            courseIds: query.courseIds?.length ? query.courseIds : undefined,
            packageIds: query.packageIds?.length ? query.packageIds : undefined,
            // "ALL" là mặc định của BE khi vắng mặt — đừng gửi, để URL sạch.
            status: query.status && query.status !== "ALL" ? query.status : undefined,
            from: query.from || undefined,
            to: query.to || undefined,
          },
          // BẮT BUỘC: axios mặc định serialize mảng thành `courseIds[]=a&courseIds[]=b`, mà Spring
          // `@RequestParam List<String>` chỉ nhận tham số tên ĐÚNG là `courseIds` — bộ lọc sẽ im
          // lặng không có tác dụng (không lỗi, chỉ trả sai kết quả). `indexes: null` cho ra
          // `courseIds=a&courseIds=b`, đúng thứ BE đọc.
          paramsSerializer: { indexes: null },
        })
        .then((r) => r.data as StudentEmailExport),
  });
}
