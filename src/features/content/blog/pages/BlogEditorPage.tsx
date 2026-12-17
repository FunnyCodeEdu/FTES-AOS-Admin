import { useEffect, useRef, useState } from "react";
import { useBlocker, useNavigate, useParams } from "react-router-dom";
import {
  Button,
  Card,
  Form,
  Input,
  Modal,
  Select,
  Skeleton,
  Space,
  Typography,
  Upload,
  message,
} from "antd";
import type { UploadProps } from "antd";
import { ArrowLeftOutlined, FolderOutlined, UploadOutlined } from "@ant-design/icons";
import {
  useBlogCategories,
  useBlogPost,
  useCreateBlogPost,
  usePublishBlogPost,
  useUnpublishBlogPost,
  useUpdateBlogPost,
  useUploadBlogMedia,
} from "../api/blog.api";
import { MarkdownEditor } from "../components/MarkdownEditor";
import { BlogCategoryModal } from "../components/BlogCategoryModal";
import type { BlogPostFormValues } from "../types";

const COVER_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_COVER_IMAGE_BYTES = 10 * 1024 * 1024;

function isCoverImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password;
  } catch {
    return false;
  }
}

// Vietnamese-aware slugifier: strip diacritics, keep [a-z0-9-].
function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function BlogEditorPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [form] = Form.useForm<BlogPostFormValues>();

  const [dirty, setDirty] = useState(false);
  const [slugEdited, setSlugEdited] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  // Saved via the buttons — lets the navigation blocker skip the confirm.
  const savedRef = useRef(false);
  const coverUploadInFlight = useRef(false);
  const coverUploadScope = useRef(0);
  const coverUrl = (Form.useWatch("thumbnailUrl", form) ?? "").trim();

  useEffect(() => () => { coverUploadScope.current += 1; }, [id]);

  const { data: post, isLoading } = useBlogPost(id);
  const { data: categories } = useBlogCategories();
  const createPost = useCreateBlogPost();
  const updatePost = useUpdateBlogPost(id);
  const publishPost = usePublishBlogPost();
  const unpublishPost = useUnpublishBlogPost();
  const uploadCover = useUploadBlogMedia();

  const isSaving = createPost.isPending || updatePost.isPending;
  const isUploadingCover = uploadCover.isPending;
  const isChangingPost = isSaving || publishPost.isPending || unpublishPost.isPending;

  useEffect(() => {
    if (post) {
      form.setFieldsValue({
        title: post.title,
        slug: post.slug,
        categoryId: post.categoryId,
        thumbnailUrl: post.thumbnailUrl ?? "",
        content: post.content,
      });
      setSlugEdited(true);
      setDirty(false);
    }
  }, [post, form]);

  // Warn on browser tab close/reload with unsaved changes.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty || isUploadingCover) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, isUploadingCover]);

  // Block in-app navigation while there are unsaved changes.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (isUploadingCover || (dirty && !savedRef.current))
      && currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (blocker.state === "blocked") {
      Modal.confirm({
        title: "Rời khỏi trang?",
        content: "Bạn có thay đổi chưa lưu. Rời trang sẽ mất các thay đổi này.",
        okText: "Rời trang",
        okType: "danger",
        cancelText: "Ở lại",
        onOk: () => blocker.proceed?.(),
        onCancel: () => blocker.reset?.(),
      });
    }
  }, [blocker]);

  const handleValuesChange = (
    changed: Partial<BlogPostFormValues>,
    all: BlogPostFormValues
  ) => {
    savedRef.current = false;
    setDirty(true);
    if ("slug" in changed) {
      setSlugEdited(true);
    }
    if ("title" in changed && !slugEdited) {
      form.setFieldValue("slug", slugify(all.title ?? ""));
    }
  };

  const pickCoverImage: UploadProps["beforeUpload"] = (file) => {
    if (coverUploadInFlight.current || isChangingPost) return Upload.LIST_IGNORE;

    if (!COVER_IMAGE_TYPES.includes(file.type.toLowerCase())) {
      message.error("Chỉ chấp nhận ảnh PNG, JPG, WebP hoặc GIF.");
      return Upload.LIST_IGNORE;
    }
    if (file.size === 0 || file.size > MAX_COVER_IMAGE_BYTES) {
      message.error(file.size === 0 ? "Ảnh không được rỗng." : "Ảnh tối đa 10 MB.");
      return Upload.LIST_IGNORE;
    }

    const scope = coverUploadScope.current;
    coverUploadInFlight.current = true;
    void uploadCover.mutateAsync(file).then(({ secureUrl }) => {
      if (coverUploadScope.current !== scope) return;
      if (!secureUrl || !isCoverImageUrl(secureUrl)) {
        message.error("Máy chủ chưa trả về đường dẫn ảnh hợp lệ.");
        return;
      }
      form.setFieldValue("thumbnailUrl", secureUrl);
      savedRef.current = false;
      setDirty(true);
    }).catch(() => {
      // The Blog media mutation displays the upload error.
    }).finally(() => {
      coverUploadInFlight.current = false;
    });
    return Upload.LIST_IGNORE;
  };

  // Persist (create or update), returns the post id for follow-up publish.
  const persist = async (values: BlogPostFormValues): Promise<string | undefined> => {
    const slug = values.slug.trim();
    if (isEdit) {
      await updatePost.mutateAsync({ ...values, slug: slug === post?.slug ? undefined : slug, version: post?.version });
      return id;
    }
    const created = await createPost.mutateAsync({ ...values, slug: slugEdited ? slug : undefined });
    return created.id;
  };

  const handleSaveDraft = () => {
    if (coverUploadInFlight.current) return;
    form.validateFields().then(async (values: BlogPostFormValues) => {
      try {
        const savedId = await persist(values);
        savedRef.current = true;
        setDirty(false);
        message.success("Đã lưu nháp");
        if (!isEdit && savedId) {
          navigate(`/content/blog/${savedId}`, { replace: true });
        }
      } catch {
        // errors surfaced via mutation onError (handleAdminMutationError)
      }
    });
  };

  const handlePublish = () => {
    if (coverUploadInFlight.current) return;
    form.validateFields().then(async (values: BlogPostFormValues) => {
      let savedId: string | undefined;
      try {
        savedId = await persist(values);
        savedRef.current = true;
        setDirty(false);
        if (savedId) {
          await publishPost.mutateAsync(savedId);
        }
        message.success("Đã xuất bản bài viết");
      } catch {
        // handled by mutation onError
      } finally {
        if (!isEdit && savedId) {
          navigate(`/content/blog/${savedId}`, { replace: true });
        }
      }
    });
  };

  const handleUnpublish = () => {
    if (!id || coverUploadInFlight.current) return;
    unpublishPost.mutate(id, {
      onSuccess: () => message.success("Đã gỡ xuất bản"),
    });
  };

  if (isEdit && isLoading && !post) {
    return (
      <Card>
        <Skeleton active paragraph={{ rows: 8 }} />
      </Card>
    );
  }

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/content/blog")}>
          Danh sách
        </Button>
        <Typography.Title level={3} style={{ margin: 0 }}>
          {isEdit ? "Sửa bài viết" : "Viết bài mới"}
        </Typography.Title>
      </Space>

      <Card>
        <Form
          form={form}
          layout="vertical"
          onValuesChange={handleValuesChange}
          initialValues={{ title: "", slug: "", thumbnailUrl: "", content: "" }}
        >
          <Form.Item
            label="Tiêu đề"
            name="title"
            rules={[{ required: true, message: "Vui lòng nhập tiêu đề" }]}
          >
            <Input placeholder="Tiêu đề bài viết" />
          </Form.Item>
          <Form.Item
            label="Slug"
            name="slug"
            rules={[
              { required: true, whitespace: true, message: "Vui lòng nhập slug" },
              { validator: (_, input?: string) => {
                const slug = input?.trim();
                if (!slug || slug === post?.slug || /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug)) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error("Slug chỉ dùng chữ thường, số và dấu gạch ngang giữa các ký tự."));
              } },
            ]}
            extra={post?.published ? "Đổi slug sẽ đổi địa chỉ công khai của bài viết." : "Tự sinh từ tiêu đề. Bạn có thể nhập slug riêng."}
          >
            <Input maxLength={500} placeholder="tieu-de-bai-viet" />
          </Form.Item>
          <Form.Item label="Danh mục">
            <Space.Compact style={{ width: "100%" }}>
              <Form.Item name="categoryId" noStyle>
                <Select
                  allowClear
                  placeholder="Chọn danh mục"
                  style={{ width: "100%" }}
                  options={(categories ?? []).map((c) => ({ label: c.name, value: c.id }))}
                />
              </Form.Item>
              {/* Quản lý danh mục ngay trong lúc viết — mở modal CRUD dùng chung với trang danh sách. */}
              <Button icon={<FolderOutlined />} onClick={() => setCategoryModalOpen(true)}>
                Quản lý
              </Button>
            </Space.Compact>
          </Form.Item>
          <Form.Item label="Ảnh bìa" extra="PNG, JPG, WebP hoặc GIF · tối đa 10 MB">
            <Space direction="vertical" size="small" style={{ width: "100%" }}>
              {isCoverImageUrl(coverUrl) && (
                <img
                  src={coverUrl}
                  alt="Xem trước ảnh bìa"
                  style={{ display: "block", width: "min(100%, 320px)", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 8 }}
                />
              )}
              <Upload
                accept={COVER_IMAGE_TYPES.join(",")}
                beforeUpload={pickCoverImage}
                showUploadList={false}
                disabled={isUploadingCover || isChangingPost}
              >
                <Button icon={<UploadOutlined />} loading={isUploadingCover}>
                  {coverUrl ? "Đổi ảnh bìa" : "Tải ảnh bìa"}
                </Button>
              </Upload>
              <Form.Item name="thumbnailUrl" noStyle>
                <Input
                  aria-label="URL ảnh bìa"
                  placeholder="Hoặc dán đường dẫn ảnh bìa"
                  disabled={isUploadingCover}
                />
              </Form.Item>
            </Space>
          </Form.Item>
          <Form.Item
            label="Nội dung"
            name="content"
            valuePropName="value"
            extra="Bạn có thể bấm Tải ảnh lên trên thanh công cụ, dán ảnh hoặc kéo thả vào nội dung."
            rules={[{ required: true, message: "Vui lòng nhập nội dung" }]}
          >
            <MarkdownEditor />
          </Form.Item>

          <Space>
            <Button onClick={handleSaveDraft} loading={isSaving} disabled={isUploadingCover}>
              Lưu nháp
            </Button>
            <Button
              type="primary"
              onClick={handlePublish}
              loading={isSaving || publishPost.isPending}
              disabled={isUploadingCover}
            >
              Xuất bản
            </Button>
            {post?.published && (
              <Button danger onClick={handleUnpublish} loading={unpublishPost.isPending} disabled={isUploadingCover}>
                Gỡ xuất bản
              </Button>
            )}
          </Space>
        </Form>
      </Card>

      <BlogCategoryModal open={categoryModalOpen} onClose={() => setCategoryModalOpen(false)} />
    </div>
  );
}
