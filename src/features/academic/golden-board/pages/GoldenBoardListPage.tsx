import { useMemo, useState } from "react";
import { Alert, Button, Card, Empty, Form, Input, Modal, Skeleton, Space, Typography, message } from "antd";
import { PlusOutlined, ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import { useSearchParams } from "react-router-dom";
import type { TableProps } from "antd";
import { Can } from "../../../../shared/permissions";
import { ApiError } from "../../../../shared/api/client";
import { handleAdminMutationError } from "../../../../shared/api/errors";
import { buildGoldenBoardPayload } from "../payload";
import { resolvedDisplayName, type GoldenBoardEntry, type GoldenBoardEntryFormValues } from "../types";
import {
  useCreateGoldenBoardEntry,
  useDeleteGoldenBoardEntry,
  useGoldenBoardEntries,
  useUpdateGoldenBoardEntry,
} from "../api/goldenBoard.api";
import { GoldenBoardTable } from "../components/GoldenBoardTable";
import { GoldenBoardEntryFormModal } from "../components/GoldenBoardEntryFormModal";

const DEFAULT_PAGE_SIZE = 10;

export default function GoldenBoardListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, isLoading, isError, error, refetch } = useGoldenBoardEntries();
  const [form] = Form.useForm<GoldenBoardEntryFormValues>();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<GoldenBoardEntry | null>(null);

  const createEntry = useCreateGoldenBoardEntry();
  const updateEntry = useUpdateGoldenBoardEntry(editing?.id);
  const deleteEntry = useDeleteGoldenBoardEntry();

  const search = searchParams.get("search") ?? "";
  const pageSize = Math.max(1, Math.floor(Number(searchParams.get("pageSize")) || DEFAULT_PAGE_SIZE));
  const filtered = useMemo(() => {
    const rows = data ?? [];
    const query = search.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter((entry) => [
      resolvedDisplayName(entry), entry.headline, entry.badgeLabel, entry.linkedUsername,
    ].some((value) => value?.toLowerCase().includes(query)));
  }, [data, search]);
  const lastPage = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(lastPage, Math.max(1, Math.floor(Number(searchParams.get("page")) || 1)));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  function updateParams(next: Record<string, string | number | undefined>) {
    const params = new URLSearchParams(searchParams);
    params.delete("term");
    Object.entries(next).forEach(([key, value]) => {
      if (value === undefined || value === "") params.delete(key);
      else params.set(key, String(value));
    });
    setSearchParams(params);
  }

  const handleTableChange: TableProps<GoldenBoardEntry>["onChange"] = (pagination) =>
    updateParams({ page: pagination.current ?? 1, pageSize: pagination.pageSize ?? DEFAULT_PAGE_SIZE });

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    form.resetFields();
  };

  const handleSubmit = (values: GoldenBoardEntryFormValues) => {
    const mutation = editing ? updateEntry : createEntry;
    mutation.mutate(buildGoldenBoardPayload(values, editing), {
      onSuccess: () => {
        message.success(editing ? "Đã cập nhật Bảng vàng" : "Đã thêm dòng Bảng vàng");
        closeForm();
      },
      onError: (err) => {
        if (err instanceof ApiError && err.errorCode === "GOLDEN_BOARD_DUPLICATE_USER") {
          form.setFields([{ name: "userId", errors: ["Tài khoản này đã được gắn vào một dòng vinh danh trùng."] }]);
          return;
        }
        handleAdminMutationError(err);
      },
    });
  };

  const handleDelete = (entry: GoldenBoardEntry) => {
    Modal.confirm({
      title: "Xoá dòng Bảng vàng",
      content: <>Xoá <strong>{resolvedDisplayName(entry)}</strong> khỏi Bảng vàng? Bạn có thể dùng công tắc “Hiện trên bảng” để tạm ẩn.</>,
      okText: "Xoá",
      okType: "danger",
      cancelText: "Huỷ",
      onOk: async () => {
        try {
          await deleteEntry.mutateAsync(entry.id);
          message.success("Đã xoá dòng Bảng vàng");
        } catch (error) {
          handleAdminMutationError(error);
          throw error;
        }
      },
    });
  };

  return (
    <div>
      <Typography.Title level={3}>Bảng vàng</Typography.Title>
      <Typography.Paragraph type="secondary">
        Vị trí ưu tiên quyết định thứ tự trên trang chủ. Ba dòng đang hiện đầu tiên lên bục vinh danh.
      </Typography.Paragraph>
      <Card>
        <Space direction="vertical" style={{ width: "100%" }} size="middle">
          <Space wrap style={{ justifyContent: "space-between", width: "100%" }}>
            <Input
              prefix={<SearchOutlined />}
              placeholder="Tìm theo tên, giới thiệu, chip"
              defaultValue={search}
              allowClear
              onChange={(event) => updateParams({ search: event.target.value || undefined, page: undefined })}
              style={{ width: 260 }}
            />
            <Space wrap>
              <Button icon={<ReloadOutlined />} onClick={() => void refetch()}>Làm mới</Button>
              <Can permissions={["goldenboard.manage"]}>
                <Button type="primary" icon={<PlusOutlined />} onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}>Thêm dòng</Button>
              </Can>
            </Space>
          </Space>
          {isError ? (
            <Alert type="error" message="Không thể tải Bảng vàng" description={error?.message}
              action={<Button size="small" onClick={() => void refetch()}>Thử lại</Button>} />
          ) : isLoading && !data ? (
            <Skeleton active paragraph={{ rows: 5 }} />
          ) : filtered.length === 0 ? (
            <Empty description={search ? "Không tìm thấy dòng phù hợp" : "Chưa có dòng nào trên Bảng vàng"} />
          ) : (
            <GoldenBoardTable
              data={pageItems}
              loading={isLoading}
              pagination={{ current: page, pageSize, total: filtered.length }}
              onChange={handleTableChange}
              onEdit={(entry) => { setEditing(entry); setFormOpen(true); }}
              onDelete={handleDelete}
            />
          )}
        </Space>
      </Card>
      <GoldenBoardEntryFormModal
        open={formOpen}
        entry={editing}
        form={form}
        onClose={closeForm}
        onSubmit={handleSubmit}
        isSubmitting={createEntry.isPending || updateEntry.isPending}
      />
    </div>
  );
}
