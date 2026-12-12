import { useEffect, useState } from "react";
import { Button, ColorPicker, DatePicker, Form, Input, InputNumber, Modal, Select, Space, Switch, Typography, Upload, message } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { getBannerImageCapabilities, uploadBannerImage } from "../api/banners.api";
import type { Banner, BannerPlacement } from "../shared/types";

interface Props {
  open: boolean; banner?: Banner | null; onClose: () => void;
  onSubmit: (values: { title: string; imageUrl: string; linkUrl?: string;
    position: BannerPlacement; order: number; activeFrom?: string; activeTo?: string;
    subtitle?: string; ctaText?: string; theme?: string }) => void;
  confirmLoading?: boolean;
}
const DEFAULT_THEME = "linear-gradient(135deg, #3F51B5 0%, #5C6BC0 60%, #7986CB 100%)";
const PRESETS = [
  ["FTES", DEFAULT_THEME], ["Xanh", "linear-gradient(135deg, #075985, #2563eb)"],
  ["Tím", "linear-gradient(135deg, #581c87, #7c3aed)"],
  ["Hồng", "linear-gradient(135deg, #9d174d, #db2777)"],
  ["Lục", "linear-gradient(135deg, #065f46, #059669)"],
  ["Cam", "linear-gradient(135deg, #9a3412, #ea580c)"],
];
const PLACEMENTS: { label: string; value: BannerPlacement }[] = [
  { label: "Danh sách khóa học", value: "courses" },
  { label: "Đầu trang chủ", value: "HOME_TOP" },
  { label: "Home Hero", value: "home-hero" },
  { label: "Sidebar", value: "sidebar" },
  { label: "Subject Top", value: "subject-top" },
];

export function BannerFormModal({ open, banner, onClose, onSubmit, confirmLoading }: Props) {
  const [form] = Form.useForm();
  const [uploading, setUploading] = useState(false);
  const [removeBackground, setRemoveBackground] = useState(false);
  const [backgroundRemovalAvailable, setBackgroundRemovalAvailable] = useState(false);
  const [imagePending, setImagePending] = useState(false);
  const [retry, setRetry] = useState(0);
  const [mobile, setMobile] = useState(false);
  const [startColor, setStartColor] = useState("#3F51B5");
  const [endColor, setEndColor] = useState("#7986CB");

  useEffect(() => {
    if (!open) return;
    form.setFieldsValue({
      title: banner?.title ?? "", subtitle: banner?.subtitle ?? "",
      imageUrl: banner?.imageUrl ?? "", linkUrl: banner?.linkUrl ?? "",
      ctaText: banner?.ctaText ?? "", theme: banner?.theme ?? "",
      position: banner?.position ?? "courses", order: banner?.order ?? 0,
      activeFrom: banner?.activeFrom ? dayjs(banner.activeFrom) : null,
      activeTo: banner?.activeTo ? dayjs(banner.activeTo) : null,
    });
    setImagePending(false); setRetry(0); setRemoveBackground(false); setMobile(false);
  }, [open, banner, form]);

  useEffect(() => {
    if (!open) return;
    let mounted = true;
    setBackgroundRemovalAvailable(false);
    getBannerImageCapabilities()
      .then((result) => { if (mounted) setBackgroundRemovalAvailable(result.backgroundRemovalAvailable); })
      .catch(() => { if (mounted) setBackgroundRemovalAvailable(false); });
    return () => { mounted = false; };
  }, [open]);

  useEffect(() => {
    if (!imagePending || !open || retry >= 18) return;
    const timer = window.setInterval(() => setRetry((n) => n + 1), 10000);
    return () => window.clearInterval(timer);
  }, [imagePending, open, retry]);

  const theme = Form.useWatch("theme", form);
  const title = Form.useWatch("title", form);
  const subtitle = Form.useWatch("subtitle", form);
  const cta = Form.useWatch("ctaText", form);
  const image = Form.useWatch("imageUrl", form);
  function setGradient(first: string, last: string) {
    setStartColor(first); setEndColor(last);
    form.setFieldValue("theme", `linear-gradient(135deg, ${first}, ${last})`);
  }
  async function selectImage(file: File) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
      message.error("Chọn ảnh PNG, JPEG hoặc WebP tối đa 10MB"); return false;
    }
    setUploading(true);
    try {
      const result = await uploadBannerImage(file, removeBackground);
      form.setFieldValue("imageUrl", result.imageUrl);
      setImagePending(result.backgroundRemovalPending);
      setRetry(0);
      message.success(result.backgroundRemovalPending ? "Đã tải ảnh lên; đang xóa phông" : "Đã tải ảnh lên cloud");
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Tải ảnh thất bại");
    } finally { setUploading(false); }
    return false;
  }
  async function save() {
    if (uploading || imagePending) { message.warning("Chờ ảnh xử lý xong rồi lưu banner"); return; }
    const values = await form.validateFields();
    onSubmit({ ...values, activeFrom: values.activeFrom?.toISOString(), activeTo: values.activeTo?.toISOString() });
  }
  return <Modal open={open} title={banner ? "Sửa banner" : "Tạo banner"} onCancel={onClose}
    onOk={save} confirmLoading={confirmLoading || uploading} okButtonProps={{ disabled: uploading || imagePending }}
    okText={banner ? "Lưu" : "Tạo"} cancelText="Huỷ" width={900}>
    <Form form={form} layout="vertical">
      <Form.Item label="Tiêu đề" name="title" rules={[{ required: true, message: "Vui lòng nhập tiêu đề" }]}><Input maxLength={200} /></Form.Item>
      <Form.Item label="Phụ đề" name="subtitle"><Input.TextArea rows={2} maxLength={255} showCount /></Form.Item>
      <Form.Item label="Ảnh chính" extra="PNG, JPEG hoặc WebP tối đa 10MB; ảnh được lưu trên cloud.">
        <Space wrap><Upload accept="image/png,image/jpeg,image/webp" showUploadList={false} beforeUpload={selectImage}>
          <Button icon={<UploadOutlined />} loading={uploading}>Tải ảnh lên</Button>
        </Upload><Switch checked={removeBackground} disabled={!backgroundRemovalAvailable}
          onChange={setRemoveBackground} /><span>Xóa phông khi tải lên</span></Space>
        {!backgroundRemovalAvailable ? <Typography.Text type="secondary" style={{ display: "block", marginTop: 6 }}>
          Xóa phông chưa được cấu hình. Bạn vẫn có thể tải ảnh bình thường.
        </Typography.Text> : null}
      </Form.Item>
      <Form.Item label="URL ảnh" name="imageUrl" rules={[{ required: true, message: "Vui lòng tải ảnh hoặc nhập URL" }]}><Input placeholder="https://..." /></Form.Item>
      <Form.Item label="Link" name="linkUrl"><Input /></Form.Item>
      <Form.Item label="Nút CTA" name="ctaText"><Input maxLength={80} placeholder="XEM CHI TIẾT" /></Form.Item>
      <Form.Item label="Màu nền" extra="Chọn mẫu hoặc chọn hai màu để tạo gradient.">
        <Space wrap>{PRESETS.map(([name, value]) => <Button size="small" key={name} onClick={() => form.setFieldValue("theme", value)}>
          <span style={{ display: "inline-block", width: 14, height: 14, borderRadius: 4, marginRight: 6,
            background: value, verticalAlign: "middle" }} />{name}</Button>)}</Space>
        <Space style={{ display: "flex", marginTop: 12 }}><span>Màu đầu</span>
          <ColorPicker value={startColor} onChangeComplete={(c) => setGradient(c.toHexString(), endColor)} />
          <span>Màu cuối</span><ColorPicker value={endColor} onChangeComplete={(c) => setGradient(startColor, c.toHexString())} />
        </Space>
      </Form.Item>
      <Form.Item label="CSS nền tùy chỉnh" name="theme"><Input placeholder={DEFAULT_THEME} maxLength={160} /></Form.Item>
      <Form.Item label="Vị trí" name="position" rules={[{ required: true }]}><Select options={PLACEMENTS} /></Form.Item>
      <Form.Item label="Thứ tự" name="order" rules={[{ required: true }]}><InputNumber min={0} style={{ width: "100%" }} /></Form.Item>
      <Form.Item label="Hiệu lực từ" name="activeFrom"><DatePicker showTime style={{ width: "100%" }} /></Form.Item>
      <Form.Item label="Hiệu lực đến" name="activeTo"><DatePicker showTime style={{ width: "100%" }} /></Form.Item>
      <Space style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <Typography.Text strong>Preview như banner ở trang khóa học</Typography.Text>
        <Space><span>Mobile</span><Switch checked={mobile} onChange={setMobile} /></Space>
      </Space>
      <div style={{ maxWidth: mobile ? 380 : undefined, margin: "0 auto" }}>
        <div style={{ minHeight: 300, display: "flex", flexDirection: mobile ? "column" : "row-reverse",
          alignItems: "center", gap: 20, overflow: "hidden", borderRadius: 16, padding: "30px 35px",
          color: "#fff", background: theme || DEFAULT_THEME }}>
          <div style={{ width: mobile ? "100%" : "50%", display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.3 }}>{title || "Tiêu đề banner"}</div>
            {subtitle ? <div style={{ fontSize: 14, opacity: 0.85 }}>{subtitle}</div> : null}
            <span style={{ width: "fit-content", border: "2px solid white", borderRadius: 999,
              padding: "4px 16px", fontSize: 12, fontWeight: 700 }}>{cta || "Xem chi tiết"}</span>
          </div>
          {image ? <div style={{ width: "45%", display: mobile ? "none" : "flex", justifyContent: "center" }}>
            <img key={`${image}-${retry}`} src={imagePending && retry ? `${image}${image.includes("?") ? "&" : "?"}previewRetry=${retry}` : image}
              alt="Ảnh chính banner" onLoad={() => setImagePending(false)}
              style={{ maxWidth: "100%", maxHeight: 280, objectFit: "contain" }} />
          </div> : null}
        </div>
      </div>
      {imagePending ? <Typography.Text type="warning">{retry >= 18
        ? "Xóa phông chưa hoàn tất. Hãy tải lại ảnh hoặc thử ảnh khác."
        : "Đang xóa phông. Preview tự tải lại; chỉ lưu sau khi ảnh hiện."}</Typography.Text> : null}
    </Form>
  </Modal>;
}
