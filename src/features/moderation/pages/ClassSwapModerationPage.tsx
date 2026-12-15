import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Card, Empty, Input, Modal, Space, Spin, Tag, Typography, message } from "antd";
import { apiClient } from "../../../shared/api/client";
import { adminErrorMessage } from "../../../shared/api/errors";

interface Swap {
  id: string;
  campus: string;
  term: string;
  subject: string;
  status: "OPEN" | "CLOSED" | "HIDDEN";
  expiresAt: string;
  currentClass: string;
  targetClass: string;
}

interface SwapPage {
  items: Swap[];
  nextCursor?: string | null;
}

const path = "/student-tools/swaps";
const queryKey = "community-class-swap-moderation";
const statusLabels = { OPEN: "Đang mở", CLOSED: "Đã đóng", HIDDEN: "Đã ẩn" };

export default function ClassSwapModerationPage() {
  const queryClient = useQueryClient();
  const [before, setBefore] = useState<string>();
  const [target, setTarget] = useState<Swap | null>(null);
  const [reason, setReason] = useState("");

  const list = useQuery({
    queryKey: [queryKey, before],
    queryFn: async () => (await apiClient.get<SwapPage>(path, { params: { before } })).data,
  });
  const hide = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      await apiClient.post(path + "/" + id + "/hide", { reason });
    },
    onSuccess: async () => {
      setTarget(null);
      message.success("Đã gỡ tin đổi lớp");
      await queryClient.invalidateQueries({ queryKey: [queryKey] });
    },
  });

  return <section>
    <Typography.Title level={3}>Tin đổi lớp</Typography.Title>
    {list.isLoading && <Spin />}
    {list.error && <Alert showIcon type="error" message={adminErrorMessage(list.error)}
      action={<Button onClick={() => void list.refetch()}>Thử lại</Button>} />}
    {list.data?.items.length === 0 && <Empty description="Chưa có tin đổi lớp" />}
    <Space direction="vertical" style={{ width: "100%" }}>
      {list.data?.items.map((entry) => <Card key={entry.id}
        title={entry.currentClass + " → " + entry.targetClass}
        extra={<Tag>{entry.status === "OPEN" && Date.parse(entry.expiresAt) <= Date.now()
          ? "Đã hết hạn" : statusLabels[entry.status]}</Tag>}>
        <Typography.Text type="secondary">{[entry.campus, entry.term, entry.subject].join(" · ")}</Typography.Text>
        {entry.status === "OPEN" && <div style={{ marginTop: 12 }}>
          <Button danger onClick={() => {
            hide.reset();
            setReason("");
            setTarget(entry);
          }}>Gỡ tin</Button>
        </div>}
      </Card>)}
    </Space>
    <Space style={{ marginTop: 14 }}>
      {before && <Button onClick={() => setBefore(undefined)}>Trang đầu</Button>}
      {list.data?.nextCursor && <Button onClick={() => setBefore(list.data?.nextCursor ?? undefined)}>Trang tiếp</Button>}
    </Space>
    <Modal open={target !== null} title="Gỡ tin đổi lớp" okText="Gỡ tin" cancelText="Hủy"
      onCancel={() => { if (!hide.isPending) setTarget(null); }}
      okButtonProps={{ disabled: !reason.trim(), danger: true }} confirmLoading={hide.isPending}
      onOk={() => { if (target && reason.trim()) hide.mutate({ id: target.id, reason: reason.trim() }); }}>
      <Typography.Paragraph>Tin sẽ bị gỡ khỏi danh sách công khai và kết quả ghép cặp.</Typography.Paragraph>
      <Input.TextArea aria-label="Lý do gỡ tin" placeholder="Lý do gỡ tin" rows={3} maxLength={500}
        value={reason} onChange={(event) => setReason(event.target.value)} />
      {hide.error && <Alert style={{ marginTop: 10 }} type="error" showIcon message={adminErrorMessage(hide.error)} />}
    </Modal>
  </section>;
}
