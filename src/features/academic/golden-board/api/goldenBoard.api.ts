import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../../../shared/api/client";
import type { GoldenBoardEntry, GoldenBoardEntryUpsertRequest } from "../types";
const key = ["golden-board", "entries"] as const;

/**
 * Bảng vàng chung. Endpoint nằm dưới `/api/v1/admin/golden-board/**` → dùng `apiClient` (base
 * `/api/v1/admin`); envelope `{code,message,data}` đã được interceptor bóc nên `r.data` chính là
 * payload. Cả đọc lẫn ghi gate MỘT leaf `goldenboard.manage`.
 *
 * Mutation KHÔNG gắn `onError: handleAdminMutationError` như terms: trang cần bắt riêng 409
 * GOLDEN_BOARD_DUPLICATE_USER để gắn lỗi lên đúng ô tài khoản (khuôn CampusListPage với
 * COMMUNITY_CAMPUS_CODE_EXISTS), rồi mới rơi về bảng thông báo chung.
 */

// AdminGoldenBoardEntryView thô: map phòng thủ để `lines` luôn là mảng và các field tuỳ chọn luôn
// là null thay vì undefined (form phân biệt "chưa nhập" với "đã xoá").
interface RawGoldenBoardEntry {
  id: string;
  termId?: string | null;
  rank?: number;
  userId?: string | null;
  linkedUsername?: string | null;
  linkedDisplayName?: string | null;
  linkedAvatarUrl?: string | null;
  displayName?: string | null;
  photoUrl?: string | null;
  headline?: string | null;
  badgeLabel?: string | null;
  lines?: string[] | null;
  active?: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}

function mapEntry(raw: RawGoldenBoardEntry): GoldenBoardEntry {
  return {
    id: raw.id,
    termId: raw.termId ?? "",
    rank: raw.rank ?? 0,
    userId: raw.userId ?? null,
    linkedUsername: raw.linkedUsername ?? null,
    linkedDisplayName: raw.linkedDisplayName ?? null,
    linkedAvatarUrl: raw.linkedAvatarUrl ?? null,
    displayName: raw.displayName ?? null,
    photoUrl: raw.photoUrl ?? null,
    headline: raw.headline ?? null,
    badgeLabel: raw.badgeLabel ?? null,
    lines: Array.isArray(raw.lines) ? raw.lines : [],
    active: raw.active ?? false,
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
  };
}

/** Tất cả dòng vinh danh, gồm cả những dòng đang ẩn. */
export function useGoldenBoardEntries() {
  return useQuery<GoldenBoardEntry[], Error>({
    queryKey: key,
    queryFn: () =>
      apiClient.get("/golden-board/entries").then((r) => {
        const data = r.data as RawGoldenBoardEntry[] | { items?: RawGoldenBoardEntry[] } | null;
        const rows = Array.isArray(data) ? data : data?.items ?? [];
        return rows.map(mapEntry);
      }),
  });
}

export function useCreateGoldenBoardEntry() {
  const qc = useQueryClient();
  return useMutation<GoldenBoardEntry, Error, GoldenBoardEntryUpsertRequest>({
    mutationFn: (body) =>
      apiClient
        .post("/golden-board/entries", body)
        .then((r) => mapEntry(r.data as RawGoldenBoardEntry)),
    onSuccess: () => {
      return qc.invalidateQueries({ queryKey: key });
    },
  });
}

export function useUpdateGoldenBoardEntry(entryId: string | undefined) {
  const qc = useQueryClient();
  return useMutation<GoldenBoardEntry, Error, GoldenBoardEntryUpsertRequest>({
    mutationFn: (body) =>
      apiClient
        .put(`/golden-board/entries/${entryId}/global`, body)
        .then((r) => mapEntry(r.data as RawGoldenBoardEntry)),
    onSuccess: () => {
      return qc.invalidateQueries({ queryKey: key });
    },
  });
}

export function useDeleteGoldenBoardEntry() {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (entryId) =>
      apiClient.delete(`/golden-board/entries/${entryId}`).then(() => undefined),
    onSuccess: () => {
      return qc.invalidateQueries({ queryKey: key });
    },
  });
}
