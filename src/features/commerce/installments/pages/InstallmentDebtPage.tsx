import { useRef, useState } from "react";
import { Alert, Button, Card, Form, Input, Modal, Space, Switch, Tag, Typography, message } from "antd";
import dayjs from "dayjs";
import { Can } from "../../../../shared/permissions";
import { ResponsiveTable } from "../../../../shared/components/ResponsiveTable";
import { formatVND } from "../../shared/utils";
import { useCollectInstallment, useInstallmentDebts } from "../api/installments.api";
import type { Debt, InstallmentStep } from "../api/installments.api";

/** Outstanding tuition, accessible only through the commerce permission-driven admin route. */
export default function InstallmentDebtPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const debts = useInstallmentDebts({ page, size, search, overdueOnly });
  const collect = useCollectInstallment();
  const [target, setTarget] = useState<{ debt: Debt; step: InstallmentStep; receiptId: string } | null>(null);
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const open = (debt: Debt) => {
    const step = debt.plan.steps.find((s) => !s.paidAt);
    if (!step) return;
    setTarget({ debt, step, receiptId: crypto.randomUUID() }); setReference(""); setError(null);
  };
  const confirm = async () => {
    if (!target || inFlight.current) return;
    if (!reference.trim()) { setError("Nhập mã giao dịch hoặc ghi chú xác nhận đã nhận tiền."); return; }
    inFlight.current = true; setError(null);
    try {
      await collect.mutateAsync({ id: target.debt.plan.id, step: target.step.number, amount: target.step.amount,
        receiptId: target.receiptId, reference: reference.trim() });
      void message.success("Đã ghi nhận khoản thu và cập nhật quyền học."); setTarget(null);
    } catch (e) { setError(e instanceof Error ? e.message : "Không thể xác nhận khoản thu. Vui lòng tải lại."); }
    finally { inFlight.current = false; }
  };
  const action = (d: Debt) => <Can permissions={["admin.commerce.manage"]}>
    <Button onClick={() => open(d)}>Xác nhận đã thu</Button>
  </Can>;
  return <div>
    <Typography.Title level={3}>Trả góp & công nợ học phí</Typography.Title>
    <Alert type="info" showIcon message="Thu 40% – 30% – 30%, không lãi. Kỳ 2 sau 14 ngày, kỳ 3 sau 28 ngày kể từ cọc. Quá hạn tạm dừng quyền học trả phí." style={{ marginBottom: 16 }} />
    <Card style={{ marginBottom: 16 }}><Space wrap>
      <Input.Search aria-label="Tìm công nợ" placeholder="Khóa học, số điện thoại hoặc ID học viên" allowClear
        onSearch={(value) => { setSearch(value); setPage(1); }} style={{ width: 320, maxWidth: "100%" }} />
      <Space><Switch checked={overdueOnly} onChange={(value) => { setOverdueOnly(value); setPage(1); }} />Chỉ quá hạn</Space>
      <Button onClick={() => { void debts.refetch(); }}>Tải lại</Button>
    </Space></Card>
    {debts.isError ? <Alert type="error" showIcon message="Không tải được danh sách công nợ" description={debts.error.message} /> : null}
    <ResponsiveTable<Debt> rowKey={(d) => d.plan.id} dataSource={debts.data?.items ?? []} loading={debts.isLoading}
      pagination={{ current: page, pageSize: size, total: debts.data?.total ?? 0, showSizeChanger: true,
        onChange: (p, s) => { setPage(s === size ? p : 1); setSize(s); } }}
      columns={[
        { title: "Học viên", render: (_, d) => <Space direction="vertical" size={0}><span>{d.email ?? d.plan.userId}</span><Typography.Text type="secondary">{d.plan.phone}</Typography.Text></Space> },
        { title: "Khóa học", dataIndex: ["plan", "courseTitle"] },
        { title: "Đã thu", render: (_, d) => formatVND(d.plan.paidAmount) },
        { title: "Còn nợ", render: (_, d) => <strong>{formatVND(d.plan.remainingAmount)}</strong> },
        { title: "Kỳ tiếp theo", render: (_, d) => { const s = d.plan.steps.find((row) => !row.paidAt); return s ? `Đợt ${s.number}: ${formatVND(s.amount)}` : "—"; } },
        { title: "Đến hạn", render: (_, d) => d.plan.nextDueAt ? dayjs(d.plan.nextDueAt).format("DD/MM/YYYY HH:mm") : "Chờ cọc" },
        { title: "Quyền học", render: (_, d) => <Tag color={d.plan.overdue ? "error" : "processing"}>{d.plan.overdue ? "Quá hạn" : `${d.plan.allowedPercent}% nội dung`}</Tag> },
        { title: "Thao tác", render: (_, d) => action(d) },
      ]}
      renderMobileCard={(d) => <Card title={d.plan.courseTitle} extra={<Tag color={d.plan.overdue ? "error" : "processing"}>{d.plan.overdue ? "Quá hạn" : `${d.plan.allowedPercent}%`}</Tag>}>
        <p>{d.email ?? d.plan.userId}</p><p>{d.plan.phone}</p><p>Đã thu: {formatVND(d.plan.paidAmount)}</p>
        <p>Còn nợ: <strong>{formatVND(d.plan.remainingAmount)}</strong></p>
        <p>Đến hạn: {d.plan.nextDueAt ? dayjs(d.plan.nextDueAt).format("DD/MM/YYYY HH:mm") : "Chờ cọc"}</p>{action(d)}
      </Card>} />
    <Modal title="Xác nhận đã nhận tiền" open={!!target} onCancel={() => { if (!inFlight.current) setTarget(null); }}
      onOk={() => { void confirm(); }} confirmLoading={collect.isPending} okText="Đã thu đủ khoản này" cancelText="Hủy"
      maskClosable={!collect.isPending} closable={!collect.isPending}>
      {target ? <>
        <p>{target.debt.email ?? target.debt.plan.userId} · {target.debt.plan.courseTitle}</p>
        <Typography.Title level={4}>Đợt {target.step.number}: {formatVND(target.step.amount)}</Typography.Title>
        <Alert type="warning" showIcon message="Chỉ xác nhận khi tiền đã thực nhận. Thao tác được ghi nhật ký và sẽ mở quyền học theo kỳ đã đóng." />
        <Form layout="vertical" style={{ marginTop: 16 }}><Form.Item label="Mã giao dịch / ghi chú thu tiền" required>
          <Input.TextArea value={reference} onChange={(e) => setReference(e.target.value)} maxLength={500} disabled={collect.isPending} />
        </Form.Item></Form>
        {error ? <Alert type="error" message={error} /> : null}
      </> : null}
    </Modal>
  </div>;
}
