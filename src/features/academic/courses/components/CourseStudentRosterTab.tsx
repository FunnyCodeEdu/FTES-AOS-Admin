import { useMemo, useState } from "react";
import { Alert, Button, Card, Empty, Input, Skeleton, Space, Statistic, Table, message } from "antd";
import { CopyOutlined, DownloadOutlined, ReloadOutlined } from "@ant-design/icons";
import { ForbiddenError } from "../../../../shared/api/client";
import { useCourseStudents } from "../api/courses.api";
import { buildEmailArray, buildRosterCsv, filterStudents } from "./courseStudentRoster";

/** Owner-authorized report only: no enrollment/package-management hooks or controls. */
export function CourseStudentRosterTab({ courseId }: { courseId: string }) {
  const query = useCourseStudents(courseId);
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => filterStudents(query.data?.students ?? [], search), [query.data, search]);
  const emails = useMemo(() => buildEmailArray(filtered), [filtered]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(emails.join(", "));
      message.success(`Đã copy ${emails.length} email`);
    } catch { message.error("Trình duyệt không cho copy — dùng nút Tải CSV"); }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([buildRosterCsv(filtered)], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url; a.download = `hoc-vien-${courseId}.csv`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };
  if (query.isLoading) return <Skeleton active paragraph={{ rows: 6 }} />;
  if (query.isError) {
    const forbidden = query.error instanceof ForbiddenError;
    return <Alert showIcon type={forbidden ? "warning" : "error"}
      message={forbidden ? "Không đủ quyền xem học viên của khoá này" : "Không thể tải danh sách học viên"}
      description={forbidden ? "Chỉ người quản lý khoá học mới được xem danh sách này." : query.error.message}
      action={forbidden ? undefined : <Button icon={<ReloadOutlined />} onClick={() => void query.refetch()}>Thử lại</Button>} />;
  }
  return <Space direction="vertical" size="middle" style={{ width: "100%" }}>
    <Card size="small"><Statistic title="Tổng học viên" value={query.data?.totalStudents ?? 0} /></Card>
    <Input.Search allowClear aria-label="Tìm học viên trong khoá" placeholder="Tìm theo tên hoặc email"
      value={search} onChange={e => setSearch(e.target.value)} style={{ width: "100%", maxWidth: 420 }} />
    <Space wrap>
      <Button icon={<CopyOutlined />} disabled={!emails.length} onClick={() => void copy()}>Copy email ({emails.length})</Button>
      <Button icon={<DownloadOutlined />} disabled={!filtered.length} onClick={download}>Tải CSV</Button>
    </Space>
    <Table rowKey="userId" dataSource={filtered} size="small" scroll={{ x: 500 }}
      columns={[{ title: "Học viên", dataIndex: "username", width: 180 }, { title: "Email", dataIndex: "email" }]}
      locale={{ emptyText: <Empty description={search ? "Không có học viên khớp tìm kiếm" : "Chưa có học viên nào"} /> }}
      pagination={{ pageSize: 20, hideOnSinglePage: true, showSizeChanger: false }} />
  </Space>;
}
