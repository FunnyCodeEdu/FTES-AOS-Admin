import { useEffect, useState } from "react";
import { Select } from "antd";
import { useQuery } from "@tanstack/react-query";
import { coreClient } from "../../../../shared/api/client";
import type { GoldenBoardEntry } from "../types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ProfileOption {
  userId: string;
  username: string;
  displayName: string | null;
}

interface AccountOption {
  value: string;
  label: string;
}

interface AccountSelectProps {
  id?: string;
  value?: string;
  onChange?: (id?: string) => void;
  enabled: boolean;
  disabled: boolean;
  entry?: GoldenBoardEntry | null;
}

export function GoldenBoardAccountSelect({
  id,
  value,
  onChange,
  enabled,
  disabled,
  entry,
}: AccountSelectProps) {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedOption, setSelectedOption] = useState<AccountOption>();
  const needle = input.trim().replace(/^@/, "");
  useEffect(() => {
    if (!enabled) {
      setInput("");
      setSearch("");
      setSelectedOption(undefined);
      return;
    }
    const timer = window.setTimeout(() => setSearch(needle), 250);
    return () => window.clearTimeout(timer);
  }, [needle, enabled]);

  const query = useQuery({
    queryKey: ["golden-board-account-search", search],
    queryFn: async ({ signal }) => {
      const response = await coreClient.get<ProfileOption[]>("/profiles/mentionable", {
        signal,
        params: { q: search, limit: 10 },
      });
      return response.data ?? [];
    },
    enabled: enabled && !disabled && search.length >= 2 && !UUID_RE.test(search),
    retry: false,
  });

  const waiting = needle.length >= 2 && !UUID_RE.test(needle) && (needle !== search || query.isFetching);
  const options = (needle === search ? query.data ?? [] : []).map((account) => ({
    value: account.userId,
    label: account.displayName ? `${account.displayName} (@${account.username})` : `@${account.username}`,
  }));
  if (UUID_RE.test(input.trim()) && !options.some((option) => option.value === input.trim())) {
    options.push({ value: input.trim(), label: `Dùng ID ${input.trim()}` });
  }
  if (entry?.userId && !options.some((option) => option.value === entry.userId)) {
    options.push({ value: entry.userId, label: entry.linkedUsername ? `@${entry.linkedUsername}` : entry.userId });
  }

  return (
    <Select<string, AccountOption>
      id={id}
      value={value || undefined}
      onChange={onChange}
      disabled={disabled}
      allowClear
      showSearch
      filterOption={false}
      onSearch={setInput}
      searchValue={input}
      onBlur={() => setInput("")}
      onSelect={(_, option) => {
        setSelectedOption(option);
        setInput("");
      }}
      onClear={() => setSelectedOption(undefined)}
      labelRender={({ value: selectedValue, label }) =>
        selectedOption && selectedOption.value === selectedValue ? selectedOption.label : label ?? selectedValue
      }
      loading={waiting}
      options={options}
      placeholder="Tìm theo tên hoặc @tên người dùng, hoặc nhập UUID"
      notFoundContent={
        needle.length < 2
          ? "Nhập ít nhất 2 ký tự"
          : waiting
            ? "Đang tìm..."
            : query.isError
              ? "Không tìm được tài khoản lúc này"
              : "Không có kết quả"
      }
    />
  );
}
