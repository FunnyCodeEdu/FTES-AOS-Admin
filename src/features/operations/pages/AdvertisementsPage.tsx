import { useState } from "react";
import { Alert, Button, Card, Empty, Form, Image, Input, Modal, Space, Spin, Typography, message } from "antd";
import { EditOutlined, ReloadOutlined } from "@ant-design/icons";
import { adminErrorMessage } from "../../../shared/api/errors";
import { Can } from "../../../shared/permissions";
import {
  useCommunityAdvertisement,
  useUpdateCommunityAdvertisement,
  type AdvertisementCreative,
} from "../api/communityAdvertisement.api";

interface CreativeForm {
  title: string;
  imageUrl: string;
  linkUrl: string;
  ctaText?: string;
}

function isAllowedUrl(value: string, allowSitePath = false) {
  if (/\s|\\/.test(value)) return false;
  if (allowSitePath && value.startsWith("/") && !value.startsWith("//")) return true;
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export default function AdvertisementsPage() {
  const query = useCommunityAdvertisement();
  const update = useUpdateCommunityAdvertisement();
  const [editing, setEditing] = useState<AdvertisementCreative | null>(null);
  const [form] = Form.useForm<CreativeForm>();

  const openEditor = (creative: AdvertisementCreative) => {
    update.reset();
    form.setFieldsValue({
      title: creative.title,
      imageUrl: creative.imageUrl ?? "",
      linkUrl: creative.linkUrl,
      ctaText: creative.ctaText ?? "",
    });
    setEditing(creative);
  };

  const save = (values: CreativeForm) => {
    if (!editing || update.isPending) return;
    update.mutate({
      id: editing.id,
      updatedAt: editing.updatedAt,
      title: values.title.trim(),
      imageUrl: values.imageUrl.trim(),
      linkUrl: values.linkUrl.trim(),
      ctaText: values.ctaText?.trim() || null,
    }, {
      onSuccess: () => {
        message.success("Đã cập nhật quảng cáo Cộng đồng");
        setEditing(null);
      },
    });
  };

  const creative = query.data;

  return (
    <>
      <Typography.Title level={3}>Quảng cáo</Typography.Title>
      <Card title="Banner Cộng đồng" extra={
        <Button icon={<ReloadOutlined />} loading={query.isFetching} onClick={() => void query.refetch()}>
          Làm mới
        </Button>
      }>
        {query.isLoading && <Spin />}
        {query.isError && <Alert type="error" message="Chưa tải được quảng cáo" description={adminErrorMessage(query.error)} />}
        {query.isSuccess && !creative && <Empty description="Chưa có quảng cáo đang hiển thị ở Cộng đồng" />}
        {creative && (
          <Space direction="vertical" size={12} style={{ width: "100%", maxWidth: 460 }}>
            {creative.imageUrl && <Image src={creative.imageUrl} alt={creative.title} style={{ width: "100%", borderRadius: 8 }} />}
            <Typography.Title level={5} style={{ margin: 0 }}>{creative.title}</Typography.Title>
            {creative.ctaText && <Typography.Text>{creative.ctaText}</Typography.Text>}
            <Typography.Text code style={{ overflowWrap: "anywhere" }}>{creative.linkUrl}</Typography.Text>
            <Can permissions={["advertisement.manage"]}>
              <Button type="primary" icon={<EditOutlined />} onClick={() => openEditor(creative)}>Sửa quảng cáo</Button>
            </Can>
          </Space>
        )}
      </Card>

      <Modal
        open={Boolean(editing)}
        title="Sửa quảng cáo Cộng đồng"
        okText="Lưu"
        cancelText="Hủy"
        onOk={() => form.submit()}
        onCancel={() => setEditing(null)}
        confirmLoading={update.isPending}
        closable={!update.isPending}
        keyboard={!update.isPending}
        maskClosable={!update.isPending}
        cancelButtonProps={{ disabled: update.isPending }}
      >
        {update.isError && <Alert type="error" message={adminErrorMessage(update.error)} style={{ marginBottom: 16 }} />}
        <Form form={form} layout="vertical" onFinish={save} disabled={update.isPending}>
          <Form.Item name="title" label="Tiêu đề" rules={[{ required: true, whitespace: true, message: "Nhập tiêu đề" }]}>
            <Input maxLength={300} />
          </Form.Item>
          <Form.Item name="imageUrl" label="URL ảnh banner" rules={[
            { required: true, message: "Nhập URL ảnh" },
            { validator: (_, value: string | undefined) =>
              !value || isAllowedUrl(value.trim()) ? Promise.resolve() : Promise.reject(new Error("Dùng URL ảnh HTTP(S)")) },
          ]}>
            <Input maxLength={2048} placeholder="https://..." />
          </Form.Item>
          <Form.Item name="linkUrl" label="Link đích" rules={[
            { required: true, message: "Nhập link đích" },
            { validator: (_, value: string | undefined) =>
              !value || isAllowedUrl(value.trim(), true) ? Promise.resolve() : Promise.reject(new Error("Dùng URL HTTP(S) hoặc đường dẫn FTES")) },
          ]}>
            <Input maxLength={1024} placeholder="/courses" />
          </Form.Item>
          <Form.Item name="ctaText" label="Nhãn nút">
            <Input maxLength={120} placeholder="Tìm hiểu ngay" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
