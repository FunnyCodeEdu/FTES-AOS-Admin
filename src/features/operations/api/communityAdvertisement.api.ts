import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../../shared/api/client";

const PATH = "/advertisements/community-rail";
const KEY = ["advertisements", "community-rail"] as const;

export async function uploadCommunityAdvertisementImage(file: File) {
  const body = new FormData();
  body.append("file", file, file.name);
  const response = await apiClient.post<{ imageUrl: string }>(`${PATH}/image`, body, {
    headers: { "Content-Type": undefined },
    timeout: 120_000,
  });
  return response.data.imageUrl;
}

export interface AdvertisementCreative {
  id: string;
  title: string;
  imageUrl: string | null;
  linkUrl: string;
  ctaText: string | null;
  updatedAt: string;
}

interface UpdateAdvertisement {
  id: string;
  updatedAt: string;
  title: string;
  imageUrl: string;
  linkUrl: string;
  ctaText: string | null;
}

export function useCommunityAdvertisement() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => (await apiClient.get<AdvertisementCreative | null>(PATH)).data ?? null,
    retry: false,
  });
}

export function useUpdateCommunityAdvertisement() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: UpdateAdvertisement) =>
      (await apiClient.patch<AdvertisementCreative>(`${PATH}/${id}`, body)).data,
    onSuccess: (creative) => {
      client.setQueryData(KEY, creative);
      return client.invalidateQueries({ queryKey: KEY });
    },
  });
}
