import { act, useState, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderComponent, waitFor } from "../../../../shared/testing/hookHarness";

const student = {
  userId: "055d5371-0315-41c4-8c67-3b4ed03ed957",
  username: "minhan-test",
  displayName: "Minh An Kiểm Thử",
};
const label = "Minh An Kiểm Thử (@minhan-test)";

vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ enabled }: { enabled: boolean }) => ({
    data: enabled ? [student] : [],
    isFetching: false,
  }),
}));

interface Option {
  value: string;
  label: string;
}

vi.mock("antd", () => ({
  Select: ({
    value, options, onSearch, onSelect, onChange, onClear, labelRender,
  }: {
    value?: string;
    options: Option[];
    onSearch: (input: string) => void;
    onSelect: (id: string, option: Option) => void;
    onChange: (id?: string) => void;
    onClear: () => void;
    labelRender?: (choice: { value: string; label?: string }) => ReactNode;
  }) => {
    const matched = options.find((option) => option.value === value);
    return (
      <>
        <button data-search onClick={() => onSearch("@minhan-test")}>Tìm</button>
        {options.map((option) => (
          <button key={option.value} data-option onClick={() => {
            onChange(option.value);
            onSelect(option.value, option);
          }}>
            {option.label}
          </button>
        ))}
        <button data-clear onClick={() => {
          onClear();
          onChange(undefined);
        }}>
          Xóa
        </button>
        <output>{value && (labelRender?.({ value, label: matched?.label }) ?? matched?.label ?? value)}</output>
      </>
    );
  },
}));

const { GoldenBoardAccountSelect } = await import("./GoldenBoardAccountSelect");

describe("GoldenBoardAccountSelect", () => {
  it("giữ tên đã chọn sau khi danh sách tìm kiếm biến mất, rồi xoá được", async () => {
    const changed = vi.fn();
    function Harness() {
      const [value, setValue] = useState<string>();
      return <GoldenBoardAccountSelect value={value} onChange={(id) => {
        changed(id);
        setValue(id);
      }} enabled disabled={false} />;
    }

    const { container, unmount } = renderComponent(<Harness />);
    const button = (selector: string) => container.querySelector<HTMLButtonElement>(selector);
    try {
      act(() => button("[data-search]")!.click());
      await waitFor(() => expect(button("[data-option]")?.textContent).toBe(label));
      act(() => button("[data-option]")!.click());

      expect(changed).toHaveBeenLastCalledWith(student.userId);
      expect(button("[data-option]")).toBeNull();
      expect(container.querySelector("output")?.textContent).toBe(label);

      act(() => button("[data-clear]")!.click());
      expect(changed).toHaveBeenLastCalledWith(undefined);
      expect(container.querySelector("output")?.textContent).toBe("");
    } finally {
      unmount();
    }
  });
});