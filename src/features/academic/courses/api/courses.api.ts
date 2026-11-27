import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, coreClient } from "../../../../shared/api/client";
import { graphqlRequest, toGraphQLSortOrder } from "../../../../shared/api/graphql";
import { handleAdminMutationError } from "../../../../shared/api/errors";
import type {
  Course,
  CourseDetail,
  CourseFormValues,
  CourseListParams,
  CoursePackage,
  CourseStatus,
  CourseTreeNode,
  CourseType,
  CreateEntitlementRequest,
  CreatePackageRequest,
  PackageEntitlement,
  PaginatedResponse,
  UpdatePackageRequest,
} from "../../types";
import type { LessonType } from "../../lessons/types";
import { coursesKeys } from "./courses.keys";

const ADMIN_COURSE_QUERY = `query AdminCourse($id: ID!) {
  adminCourse(id: $id) {
    id
    title
    slugName
    status
    saleMode
    imageHeader
    description
    categoryId
    level
    contentCourse
    totalPrice
    salePrice
    subjectId
    subjectName
    sections {
      id
      name
      description
      sortOrder
      lessons {
        id
        name
        description
        type
        sortOrder
        free
        videoStatus
      }
    }
  }
}`;

interface AdminCourseGql {
  id: string;
  title: string;
  slugName: string;
  status: string;
  saleMode?: string | null;
  imageHeader?: string | null;
  description?: string | null;
  categoryId?: string | null;
  level?: string | null;
  contentCourse?: string | null;
  totalPrice?: number | null;
  salePrice?: number | null;
  /**
   * Môn học được gắn với khoá. Liên kết nằm ở bảng ánh xạ `subject.workspace_links` chứ KHÔNG phải
   * một cột trên `course.courses`, nên nó không đi kèm projection khoá và BE phải hỏi riêng.
   * `null` = khoá chưa gắn môn nào (hợp lệ).
   */
  subjectId?: string | null;
  subjectName?: string | null;
  sections: Array<{
    id: string;
    name: string;
    description?: string | null;
    sortOrder: number;
    lessons: Array<{
      id: string;
      name: string;
      description?: string | null;
      type: string;
      sortOrder: number;
      free: boolean;
    }>;
  }>;
}

/** BE course status (UPPERCASE) → FE CourseStatus (lowercase). */
function mapCourseStatus(status: string): CourseStatus {
  switch (status) {
    case "PUBLISHED":
      return "published";
    case "ARCHIVED":
      return "archived";
    case "REVIEW":
      return "review";
    default:
      return "draft";
  }
}

/** adminCourse(id) → CourseDetail; node dùng BE id làm key (node đã tồn tại). */
function mapAdminCourseToDetail(c: AdminCourseGql): CourseDetail {
  const tree: CourseTreeNode[] = c.sections.map((section) => ({
    id: section.id,
    key: section.id,
    title: section.name,
    description: section.description,
    type: "section",
    children: section.lessons.map((lesson) => ({
      id: lesson.id,
      key: lesson.id,
      title: lesson.name,
      description: lesson.description,
      type: "lesson",
      lessonType: lesson.type as LessonType,
      // Cờ miễn phí (học thử toàn bài) — thread xuống toggle "Miễn phí" ở LessonExercisesCard.
      free: lesson.free,
    })),
  }));
  const now = new Date().toISOString();
  const status = mapCourseStatus(c.status);
  return {
    id: c.id,
    // Trước đây hai trường này hardcode chuỗi rỗng vì BE không trả về, nên ô "Môn học" ở màn quản
    // trị LUÔN trống — kể cả với khoá đã gắn môn hẳn hoi.
    subjectId: c.subjectId ?? "",
    subjectName: c.subjectName ?? "",
    slugName: c.slugName,
    name: c.title,
    // Tóm tắt/danh mục đọc từ projection admin — trước đây hardcode rỗng nên form luôn hiện ô trống
    // dù khoá đã có dữ liệu, và người dùng tưởng là chưa đặt.
    summary: c.description ?? "",
    status,
    workflowStatus: status,
    lecturerIds: [],
    // Giá gốc hiện tại (BE adminCourse.totalPrice) — trước đây bỏ trống nên ô "Giá gốc" luôn rỗng và
    // lưu xong refetch lại rỗng. `?? undefined` để 0/null không làm form hiểu nhầm.
    basePrice: c.totalPrice ?? undefined,
    salePrice: c.salePrice ?? undefined,
    saleMode: (c.saleMode as CourseType) ?? undefined,
    categoryId: c.categoryId ?? undefined,
    level: c.level ?? undefined,
    contentCourse: c.contentCourse ?? undefined,
    imageHeader: c.imageHeader ?? null,
    createdAt: now,
    updatedAt: now,
    tree,
    publishChecklist: [],
  };
}

const ADMIN_COURSES_QUERY = `query AdminCourses($filter: AdminCourseFilter, $page: PageInput) {
  adminCourses(filter: $filter, page: $page) {
    items {
      id
      title
      status
      saleMode
      imageHeader
    }
    total
    page
    size
  }
}`;

/** Hình dạng `input AdminCourseFilter` của GraphQL BE (schema.graphqls). */
export interface AdminCourseFilterInput {
  q?: string;
  subjectId?: string;
  status?: string;
  type?: CourseType;
  lecturerId?: string;
  sortBy?: string;
  sortOrder?: "ASC" | "DESC";
}

/**
 * Params URL của trang danh sách → `AdminCourseFilter`. Chỉ mang field có giá trị (BE coi thiếu
 * field = không lọc). Đổi tên field theo hợp đồng GraphQL: `search`→`q`, `courseType`→`type`
 * (enum CourseType LEGACY/PACKAGE — admin-course-management-refinements). `subjectId` gửi kèm dù BE
 * hiện BỎ QUA (reserved, course chưa có subject_id) — dropdown Subject vì thế vẫn disable
 * "sắp có" ở UI. page/pageSize KHÔNG thuộc filter (đi riêng qua PageInput).
 */
export function buildAdminCourseFilter(params: CourseListParams): AdminCourseFilterInput {
  const sortOrder = toGraphQLSortOrder(params.sortOrder);
  return {
    ...(params.search ? { q: params.search } : {}),
    ...(params.subjectId ? { subjectId: params.subjectId } : {}),
    // FE CourseStatus là lowercase nhưng BE so exact-match với status UPPERCASE trong DB.
    ...(params.status ? { status: params.status.toUpperCase() } : {}),
    ...(params.courseType ? { type: params.courseType } : {}),
    ...(params.lecturerId ? { lecturerId: params.lecturerId } : {}),
    ...(params.sortBy ? { sortBy: params.sortBy } : {}),
    ...(sortOrder ? { sortOrder } : {}),
  };
}

export function useCourses(params: CourseListParams) {
  return useQuery<PaginatedResponse<Course>, Error>({
    queryKey: coursesKeys.list(params),
    queryFn: () =>
      graphqlRequest<{
        adminCourses: {
          items: Array<{
            id: string;
            title: string;
            status: string;
            saleMode?: string;
            imageHeader?: string | null;
          }>;
          total: number;
          page: number;
          size: number;
        };
      }>(ADMIN_COURSES_QUERY, {
        filter: buildAdminCourseFilter(params),
        page: { page: Math.max(0, params.page - 1), size: params.pageSize },
      }).then((r) => {
        const now = new Date().toISOString();
        return {
          items: r.adminCourses.items.map((item) => ({
            id: item.id,
            subjectId: "",
            subjectName: "",
            name: item.title,
            summary: "",
            status: item.status as Course["status"],
            workflowStatus: item.status as Course["workflowStatus"],
            lecturerIds: [],
            basePrice: undefined,
            saleMode: item.saleMode as CourseType,
            imageHeader: item.imageHeader ?? null,
            createdAt: now,
            updatedAt: now,
          })),
          total: r.adminCourses.total,
          page: (r.adminCourses.page ?? 0) + 1,
          pageSize: r.adminCourses.size,
        };
      }),
    placeholderData: (previous) => previous,
  });
}

export function useCourse(id: string | undefined) {
  return useQuery<CourseDetail, Error>({
    queryKey: coursesKeys.detail(id),
    queryFn: () =>
      graphqlRequest<{ adminCourse: AdminCourseGql | null }>(ADMIN_COURSE_QUERY, {
        id,
      }).then((r) => {
        if (!r.adminCourse) throw new Error("Không tìm thấy khoá học");
        return mapAdminCourseToDetail(r.adminCourse);
      }),
    enabled: !!id,
  });
}

// ---------- Owner-scoped managed course detail (F1) ----------

/**
 * Shape của AdminCourseDetail projection do BE trả tại GET /api/v1/courses/{id}/manage
 * (owner-authz requireManage: ownership HOẶC COURSE grant — KHÔNG đòi admin.course.read GLOBAL).
 * Khác GraphQL adminCourse ở chỗ: gọi qua coreClient (owner-scoped), có `instructorId` để suy
 * canManage theo OWNERSHIP, và section/lesson dùng `title` (không phải `name`). Bao gồm lesson DRAFT.
 */
interface ManagedCourseApi {
  id: string;
  title: string;
  slugName: string;
  status: string;
  saleMode?: string | null;
  instructorId: string | null;
  categoryId?: string | null;
  level?: string | null;
  imageHeader?: string | null;
  sections: Array<{
    id: string;
    title: string;
    sortOrder: number;
    lessons: Array<{
      id: string;
      title: string;
      type: string;
      free: boolean;
      sortOrder: number;
    }>;
  }>;
}

/** CourseDetail + `instructorId` để trang giảng viên suy canManage = instructorId === me.user.id. */
export interface ManagedCourseDetail extends CourseDetail {
  instructorId: string | null;
}

function mapManagedCourseToDetail(c: ManagedCourseApi): ManagedCourseDetail {
  const tree: CourseTreeNode[] = (c.sections ?? []).map((section) => ({
    id: section.id,
    key: section.id,
    title: section.title,
    type: "section",
    children: (section.lessons ?? []).map((lesson) => ({
      id: lesson.id,
      key: lesson.id,
      title: lesson.title,
      type: "lesson",
      lessonType: lesson.type as LessonType,
    })),
  }));
  const now = new Date().toISOString();
  const status = mapCourseStatus(c.status);
  return {
    id: c.id,
    subjectId: "",
    subjectName: "",
    name: c.title,
    summary: "",
    status,
    workflowStatus: status,
    lecturerIds: [],
    basePrice: undefined,
    saleMode: (c.saleMode as CourseType) ?? undefined,
    categoryId: c.categoryId ?? undefined,
    level: c.level ?? undefined,
    instructorId: c.instructorId ?? null,
    imageHeader: c.imageHeader ?? null,
    createdAt: now,
    updatedAt: now,
    tree,
    publishChecklist: [],
  };
}

/**
 * Khoá do caller QUẢN LÝ (owner) — GET /api/v1/courses/{id}/manage qua coreClient (Bearer). BE
 * requireManage gác theo ownership/COURSE-grant, nên caller không có admin.course.read GLOBAL vẫn
 * đọc được khoá của mình. 403 → ForbiddenError (interceptor) → caller hiển thị lỗi, KHÔNG lộ dữ liệu.
 */
export function useManagedCourse(id: string | undefined) {
  return useQuery<ManagedCourseDetail, Error>({
    queryKey: coursesKeys.managed(id),
    queryFn: () =>
      coreClient
        .get(`/courses/${id}/manage`)
        .then((r) => mapManagedCourseToDetail(r.data as ManagedCourseApi)),
    enabled: !!id,
  });
}

export interface StudentEmailView {
  userId: string;
  username: string;
  email: string;
}

export interface CourseStudentsView {
  courseId: string;
  courseTitle: string;
  slugName: string;
  totalStudents: number;
  students: StudentEmailView[];
}

/**
 * Roster học viên của 1 course. Endpoint report LIVE, KHÔNG dưới /admin nên dùng coreClient:
 * GET /api/v1/courses/admin/reports/courses/{id}/students (owner, course.manage scope/global hoặc admin.course.manage).
 * PII (email) — không log, không đưa vào URL/query.
 */
export function useCourseStudents(courseId: string | undefined) {
  return useQuery<CourseStudentsView, Error>({
    queryKey: coursesKeys.students(courseId),
    queryFn: () =>
      coreClient
        .get(`/courses/admin/reports/courses/${courseId}/students`)
        .then((r) => r.data as CourseStudentsView),
    enabled: !!courseId,
  });
}

/**
 * Gỡ một học viên khỏi khoá (đối xứng grant enrollment). BE
 * `DELETE /api/v1/admin/courses/{id}/enrollments/{userId}` gác `admin.course.manage` + requireReason
 * → gửi {reason} trong body DELETE (dùng DeleteConfirmModal). Invalidate roster + counter để số
 * "Tổng học viên" và bảng cập nhật ngay.
 */
export function useRemoveCourseStudent(courseId: string | undefined) {
  const queryClientLocal = useQueryClient();
  return useMutation<void, Error, { userId: string; reason: string }>({
    mutationFn: ({ userId, reason }) =>
      apiClient
        .delete(`/courses/${courseId}/enrollments/${userId}`, { data: { reason } })
        .then(() => undefined),
    onSuccess: () => {
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.students(courseId) });
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.detail(courseId) });
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.managed(courseId) });
    },
    onError: handleAdminMutationError,
  });
}

/** Kết quả thêm học viên hàng loạt theo username (BE BulkEnrollResult). */
export interface BulkEnrollResult {
  added: string[];
  notFound: string[];
  failed: { username: string; message: string }[];
}

/** Body bulk enroll: danh sách username + gói muốn cấp (khoá bán theo gói). */
export interface BulkEnrollVariables {
  usernames: string[];
  /**
   * Gói cấp cho khoá `saleMode = PACKAGE`. Bỏ trống → BE suy ra gói mặc định; khoá nhiều gói mà
   * không xác định được thì BE trả 400 và username đó vào `failed` kèm lý do.
   */
  packageId?: string;
}

/**
 * Thêm NHIỀU học viên vào khoá theo USERNAME. BE `POST /admin/courses/{id}/enrollments/bulk`
 * {usernames: string[], packageId?} → {added, notFound, failed}. FE tự tách chuỗi phân tách dấu phẩy
 * thành mảng. Invalidate roster + counter để bảng/"Tổng học viên" cập nhật ngay.
 */
export function useBulkEnrollByUsername(courseId: string | undefined) {
  const queryClientLocal = useQueryClient();
  return useMutation<BulkEnrollResult, Error, BulkEnrollVariables>({
    mutationFn: ({ usernames, packageId }) =>
      apiClient
        .post(`/courses/${courseId}/enrollments/bulk`, {
          usernames,
          // Chỉ gửi khi có: BE phân biệt "không chọn gói" (suy ra mặc định) với "chọn gói rỗng".
          ...(packageId ? { packageId } : {}),
        })
        .then((r) => r.data as BulkEnrollResult),
    onSuccess: () => {
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.students(courseId) });
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.detail(courseId) });
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.managed(courseId) });
    },
    onError: handleAdminMutationError,
  });
}

/** Hình dạng body của AdminContentController.Create/UpdateCourseBody (BE). */
export interface CourseAdminBody {
  title?: string;
  subjectId?: string;
  description?: string;
}

export interface CourseThumbnailUpload {
  imageHeader: string;
}

/** Upload file vào đúng course đã tồn tại; BE tự kiểm ownership/scope của caller. */
export async function uploadCourseThumbnail(
  courseId: string,
  file: File
): Promise<CourseThumbnailUpload> {
  const form = new FormData();
  form.append("file", file, file.name);
  const response = await coreClient.put<CourseThumbnailUpload>(
    `/courses/${courseId}/thumbnail`,
    form,
    {
      headers: { "Content-Type": undefined },
      timeout: 120_000,
    }
  );
  return response.data;
}

/**
 * Form FE → body admin POST/PATCH /admin/courses. BE nhận `title`/`description` (KHÔNG phải
 * `name`/`summary` như form) — gửi sai key thì (a) tên/tóm tắt không bao giờ persist
 * (CourseCommandApiImpl chỉ set field != null) và (b) audit `Map.of("title", body.title())`
 * ném NPE → 500 cho MỌI lần Lưu/Tạo dù write đã chạy. `saleMode` không map ở đây — body admin
 * không có field đó (đổi type đi đường core PATCH riêng, xem useUpdateCourse).
 */
export function courseAdminBody(values: Partial<Omit<CourseFormValues, "saleMode">>): CourseAdminBody {
  return {
    ...(values.name !== undefined ? { title: values.name } : {}),
    // course-subject-optional: môn học không bắt buộc. Form khởi tạo subjectId = "" nên KHÔNG
    // được kiểm bằng `!== undefined`: chuỗi rỗng vẫn lọt xuống BE, nơi nó bị parse thành UUID và
    // ném 400 cho một khoá hợp lệ (khoá không thuộc môn nào). Bỏ trống thì bỏ hẳn field.
    ...(values.subjectId ? { subjectId: values.subjectId } : {}),
    ...(values.summary !== undefined ? { description: values.summary } : {}),
  };
}

/** Một danh mục khoá học (course.categories). */
export interface CourseCategory {
  id: string;
  name: string;
  slug?: string;
}

/**
 * Danh mục khoá học — `GET /api/v1/courses/categories` (công khai, không cần quyền admin).
 *
 * Trước đây màn admin KHÔNG có ô danh mục nào: BE vẫn nhận `categoryId` ở
 * `CatalogService.update`, nhưng vì form không có field nên 19/83 khoá trên prod không được xếp
 * danh mục và admin không có cách nào sửa.
 */
export function useCourseCategories() {
  return useQuery<CourseCategory[], Error>({
    queryKey: ["academic", "course-categories"],
    queryFn: async () => {
      const res = await coreClient.get("/courses/categories");
      const raw = (res.data?.data ?? res.data) as unknown;
      const list = Array.isArray(raw) ? raw : [];
      return list.map((r) => {
        const row = r as Record<string, unknown>;
        return {
          id: String(row.id ?? ""),
          name: String(row.name ?? row.title ?? row.slug ?? ""),
          slug: row.slug ? String(row.slug) : undefined,
        };
      });
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateCourse() {
  const queryClientLocal = useQueryClient();
  return useMutation<{ id: string; thumbnailError?: string }, Error, CourseFormValues>({
    mutationFn: async (values) => {
      const created = (await apiClient.post("/courses", courseAdminBody(values))).data as { id: string };
      if (!values.thumbnailFile) return created;
      try {
        await uploadCourseThumbnail(created.id, values.thumbnailFile);
        return created;
      } catch (error) {
        // Khoá đã COMMIT. Trả success kèm cảnh báo để UI đóng form, tránh bấm Tạo lần nữa và sinh
        // khoá trùng; người dùng có thể mở khoá vừa tạo rồi tải lại ảnh.
        return {
          ...created,
          thumbnailError: error instanceof Error ? error.message : "Tải ảnh thất bại",
        };
      }
    },
    onSuccess: () => {
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.lists() });
    },
  });
}

/**
 * Payload PATCH khi SỬA khoá: chỉ mang `saleMode` khi admin THẬT SỰ đổi type. Gửi lại type cũ
 * tưởng vô hại, nhưng nếu state FE cũ (khoá vừa được nâng PACKAGE ở tab khác) thì giá trị "LEGACY"
 * cũ sẽ dính guard COURSE_TYPE_DOWNGRADE_FORBIDDEN cho một lần sửa tên vô tội.
 */
export function courseUpdatePayload(
  values: CourseFormValues,
  current: Pick<Course, "saleMode" | "imageHeader">
): Partial<CourseFormValues> {
  const { saleMode, imageHeader, ...rest } = values;
  const payload: Partial<CourseFormValues> = { ...rest };
  if (saleMode && saleMode !== current.saleMode) {
    payload.saleMode = saleMode;
  }
  // GraphQL trả URL delivery đã tối ưu. Không gửi lại URL đó khi ảnh không đổi, nếu không mỗi lần
  // sửa tên sẽ ghi đè URL gốc trong DB bằng URL transformation.
  if (imageHeader !== undefined && (imageHeader ?? "") !== (current.imageHeader ?? "")) {
    payload.imageHeader = imageHeader;
  }
  return payload;
}

export function useUpdateCourse(id: string | undefined) {
  const queryClientLocal = useQueryClient();
  const invalidate = () => {
    queryClientLocal.invalidateQueries({ queryKey: coursesKeys.detail(id) });
    queryClientLocal.invalidateQueries({ queryKey: coursesKeys.lists() });
    // Trang giảng viên đọc khoá qua useManagedCourse (key managed) — sửa tên/tóm tắt/loại xong phải
    // refetch bản managed, không thì form giữ giá trị cũ khi component re-init từ course prop.
    queryClientLocal.invalidateQueries({ queryKey: coursesKeys.managed(id) });
  };
  return useMutation<Course, Error, Partial<CourseFormValues>>({
    mutationFn: async (values) => {
      const {
        saleMode, subjectId, name, summary, categoryId, level, contentCourse,
        imageHeader, slugName, thumbnailFile,
      } = values;
      let latest: Course | undefined;
      let committed = false;
      // Đổi type ĐI QUA core PATCH /api/v1/courses/{id} (CatalogService.update) — nơi DUY NHẤT có
      // guard COURSE_TYPE_DOWNGRADE_FORBIDDEN và provision gói mặc định + backfill purchase khi
      // nâng LEGACY→PACKAGE. Đổi type TRƯỚC các field khác: nếu BE từ chối thì chưa có gì bị ghi.
      if (saleMode) {
        latest = (await coreClient.patch(`/courses/${id}`, { saleMode })).data as Course;
        committed = true;
      }
      try {
        // title/description ĐI QUA CORE PATCH (CatalogService.update — owner-authz requireManage):
        // giảng viên sửa tên/tóm tắt khoá CỦA MÌNH mà không cần admin.course.manage GLOBAL (admin PATCH
        // /admin/courses/{id} đòi GLOBAL → instructor 403). Admin vẫn chạy vì có course.manage GLOBAL.
        const coreBody: Record<string, unknown> = {};
        if (name !== undefined) coreBody.title = name;
        if (summary !== undefined) coreBody.description = summary;
        // Danh mục đi cùng đường core PATCH: CatalogService.update là nơi DUY NHẤT set categoryId
        // (body admin PATCH /admin/courses không có field này). Bỏ trống thì không gửi — BE chỉ ghi
        // khi field khác null, nên gửi rỗng sẽ không xoá được danh mục mà cũng không đặt được.
        if (categoryId) coreBody.categoryId = categoryId;
        if (level) coreBody.level = level;
        if (contentCourse !== undefined) coreBody.contentCourse = contentCourse;
        if (imageHeader !== undefined) coreBody.imageHeader = imageHeader;
        // Đường dẫn công khai. CHỈ gửi khi có giá trị thật: BE coi rỗng là "giữ nguyên", nhưng gửi
        // chuỗi rỗng mỗi lần lưu là mời một thay đổi hợp đồng sau này biến nó thành lệnh xoá.
        if (slugName) coreBody.slugName = slugName;
        if (Object.keys(coreBody).length > 0) {
          latest = (await coreClient.patch(`/courses/${id}`, coreBody)).data as Course;
          committed = true;
        }
        // subjectId: CatalogService.update KHÔNG nhận subjectId → giữ đường admin PATCH (chỉ ADMIN đổi
        // môn; field subjectId disabled với instructor nên không bao giờ gửi từ luồng giảng viên).
        if (subjectId !== undefined) {
          latest = (await apiClient.patch(`/courses/${id}`, { subjectId })).data as Course;
          committed = true;
        }
        if (thumbnailFile) {
          const thumbnail = await uploadCourseThumbnail(id as string, thumbnailFile);
          latest = { ...(latest ?? {}), id, imageHeader: thumbnail.imageHeader } as Course;
          committed = true;
        }
        return latest as Course;
      } catch (err) {
        // saleMode core PATCH ở trên đã COMMIT (LEGACY→PACKAGE không đảo được) mà bước sau fail thì
        // onSuccess KHÔNG chạy — phải invalidate ngay, kẻo bảng/detail còn hiển thị type/tên cũ.
        if (committed) invalidate();
        throw err;
      }
    },
    onSuccess: invalidate,
  });
}

const BE_LESSON_TYPES = ["VIDEO", "DOCUMENT", "SLIDE"];

/** lessonType của node → type hợp lệ BE (mặc định DOCUMENT). */
function beLessonType(node: CourseTreeNode): string {
  const type = node.lessonType;
  return type && BE_LESSON_TYPES.includes(type) ? type : "DOCUMENT";
}

/** So sánh 2 dãy id theo đúng thứ tự (dùng để quyết định có cần gọi reorder không). */
function sameOrder(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((id, i) => id === b[i]);
}

/**
 * Đồng bộ cây draft xuống BE bằng cách DIFF draft ↔ server, chỉ ghi phần thay đổi (F2). Không còn
 * PATCH mọi node mỗi lần lưu:
 *  - section/lesson đã tồn tại: chỉ PATCH `name` khi tên ĐỔI (thứ tự đi qua endpoint reorder, KHÔNG
 *    PATCH sortOrder từng node nữa).
 *  - node mới (chưa có id): POST (tuần tự để lấy id section trước khi tạo lesson con).
 *  - xoá: DELETE node server không còn trong draft (xoá section cascade lesson con).
 *  - thứ tự section: POST /courses/{id}/sections/reorder { orderedIds } — CHỈ khi thứ tự khác server.
 *  - thứ tự + REPARENT lesson: PUT /courses/{id}/lessons/reorder { sections:[{sectionId,
 *    orderedLessonIds}] } — CHỈ với section có bố cục lesson đổi. Lesson xuất hiện dưới sectionId khác
 *    hiện tại → BE reparent (vá luôn lỗi mất-dữ-liệu cross-section-move âm thầm trước đây).
 * Node "assignment" (FE-only) bị bỏ qua. Không transaction: lỗi giữa chừng → refetch cho trạng thái thật.
 */
export async function reconcileCourseTree(
  courseId: string,
  draft: CourseTreeNode[],
  server: CourseTreeNode[]
): Promise<void> {
  // --- Chỉ mục trạng thái server để so sánh ---
  const serverSections = server.filter((n) => n.type === "section" && n.id);
  const serverSectionById = new Map(serverSections.map((s) => [s.id as string, s]));
  const serverLessonMeta = new Map<
    string,
    { sectionId: string; title: string; description?: string | null }
  >();
  const serverSectionLessonOrder = new Map<string, string[]>();
  for (const s of serverSections) {
    const ids: string[] = [];
    for (const l of s.children ?? []) {
      if (l.type === "lesson" && l.id) {
        serverLessonMeta.set(l.id, {
          sectionId: s.id as string,
          title: l.title,
          description: l.description,
        });
        ids.push(l.id);
      }
    }
    serverSectionLessonOrder.set(s.id as string, ids);
  }

  const keptSectionIds = new Set<string>();
  const keptLessonIds = new Set<string>();
  const orderedSectionIds: string[] = [];
  const draftSectionLessonOrder = new Map<string, string[]>();

  for (const sectionNode of draft) {
    if (sectionNode.type !== "section") continue;
    let sectionId = sectionNode.id;
    if (sectionId) {
      const serverSec = serverSectionById.get(sectionId);
      // Chỉ PATCH khi tên thật sự đổi — tránh ghi thừa (unchanged tree = 0 writes).
      if (serverSec && serverSec.title !== sectionNode.title) {
        await coreClient.patch(`/courses/sections/${sectionId}`, { name: sectionNode.title });
      }
      keptSectionIds.add(sectionId);
    } else {
      // Section mới: sortOrder gợi ý = vị trí hiện tại; reorder cuối cùng chốt lại thứ tự chuẩn.
      const res = await coreClient.post(`/courses/${courseId}/sections`, {
        name: sectionNode.title,
        sortOrder: orderedSectionIds.length,
      });
      sectionId = (res.data as { id: string }).id;
    }
    orderedSectionIds.push(sectionId);

    const lessonIds: string[] = [];
    let lessonIndex = 0;
    for (const lessonNode of sectionNode.children ?? []) {
      if (lessonNode.type !== "lesson") continue; // bỏ assignment (admin-tree-assignment-node-removal)
      const lessonSort = lessonIndex++;
      let lessonId = lessonNode.id;
      if (lessonId) {
        const meta = serverLessonMeta.get(lessonId);
        // Chỉ gửi field ĐỔI: tên và/hoặc mô tả (BE PATCH partial, field vắng = giữ nguyên).
        const patch: { name?: string; description?: string } = {};
        if (meta && meta.title !== lessonNode.title) patch.name = lessonNode.title;
        if (meta && (meta.description ?? "") !== (lessonNode.description ?? "")) {
          patch.description = lessonNode.description ?? "";
        }
        if (Object.keys(patch).length > 0) {
          await coreClient.patch(`/courses/lessons/${lessonId}`, patch);
        }
        keptLessonIds.add(lessonId);
      } else {
        const res = await coreClient.post(`/courses/sections/${sectionId}/lessons`, {
          name: lessonNode.title,
          ...(lessonNode.description ? { description: lessonNode.description } : {}),
          type: beLessonType(lessonNode),
          sortOrder: lessonSort,
          free: false,
        });
        lessonId = (res.data as { id: string }).id;
      }
      lessonIds.push(lessonId);
    }
    draftSectionLessonOrder.set(sectionId, lessonIds);
  }

  // --- Thứ tự + reparent lesson: reorder CHỈ những section có bố cục lesson đổi ---
  // CHẠY TRƯỚC bước xoá: nếu người dùng kéo bài L từ section A sang B RỒI xoá A rỗng trong CÙNG lần
  // lưu, mà xoá A trước thì cascade BE xoá luôn L (L còn parent = A trên server) → PUT reorder sau đó
  // gọi requireLesson(L) ném "Lesson not found" và bài mất vĩnh viễn. Reparent trước → L về B an toàn,
  // rồi mới xoá A (giờ đã rỗng). Đây chính là lớp mất-dữ-liệu cross-section-move mà F2 phải chặn.
  const reorderSections: Array<{ sectionId: string; orderedLessonIds: string[] }> = [];
  for (const [sectionId, lessonIds] of draftSectionLessonOrder) {
    const serverIds = serverSectionLessonOrder.get(sectionId) ?? [];
    if (!sameOrder(lessonIds, serverIds)) {
      reorderSections.push({ sectionId, orderedLessonIds: lessonIds });
    }
  }
  if (reorderSections.length > 0) {
    await coreClient.put(`/courses/${courseId}/lessons/reorder`, { sections: reorderSections });
  }

  // --- Xoá node ở server không còn trong draft (sau khi đã reparent lesson ra khỏi section sắp xoá) ---
  for (const serverSection of server) {
    if (serverSection.type !== "section" || !serverSection.id) continue;
    if (!keptSectionIds.has(serverSection.id)) {
      await coreClient.delete(`/courses/sections/${serverSection.id}`);
      continue; // section xoá → cascade lessons con (đã reparent bài cần giữ ở bước trên)
    }
    for (const serverLesson of serverSection.children ?? []) {
      if (serverLesson.type === "lesson" && serverLesson.id && !keptLessonIds.has(serverLesson.id)) {
        await coreClient.delete(`/courses/lessons/${serverLesson.id}`);
      }
    }
  }

  // --- Thứ tự section: reorder CHỈ khi khác server (có thể chạy sau xoá) ---
  const serverSectionOrder = serverSections.map((s) => s.id as string);
  if (!sameOrder(orderedSectionIds, serverSectionOrder)) {
    await coreClient.post(`/courses/${courseId}/sections/reorder`, {
      orderedIds: orderedSectionIds,
    });
  }
}

export function useSaveCourseTree(courseId: string | undefined) {
  const queryClientLocal = useQueryClient();
  return useMutation<void, Error, { draft: CourseTreeNode[]; server: CourseTreeNode[] }>({
    mutationFn: ({ draft, server }) => {
      if (!courseId) throw new Error("Missing courseId");
      return reconcileCourseTree(courseId, draft, server);
    },
    onSuccess: () => {
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.detail(courseId) });
      // Trang giảng viên (MyCourseDetailPage) treo toàn bộ trên useManagedCourse → PHẢI invalidate key
      // managed, nếu không course.tree không refetch: draft store giữ node MỚI chưa có id, bấm Lưu lần 2
      // POST lại chính section/lesson đó → nhân đôi trên server; baseline diff cũng cũ.
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.managed(courseId) });
    },
    onError: handleAdminMutationError,
  });
}

export function useUpdateCoursePricing(id: string | undefined) {
  const queryClientLocal = useQueryClient();
  return useMutation<CourseDetail, Error, { basePrice: number }>({
    mutationFn: ({ basePrice }) =>
      // Chỉ gửi totalPrice — PATCH partial giữ nguyên salePrice hiện có (form pricing admin
      // không có field salePrice; gửi salePrice=basePrice sẽ xoá discount đang set).
      coreClient
        .patch(`/courses/${id}`, { totalPrice: basePrice })
        .then((r) => r.data as CourseDetail),
    onSuccess: () => {
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.detail(id) });
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.managed(id) });
    },
    onError: handleAdminMutationError,
  });
}

// ---------- Gói khoá học ----------

/** Một dòng entitlement trong form gói. `raw` giữ bản gốc của loại editor chưa hỗ trợ (EXERCISE). */
export interface PackageEntitlementFormValues {
  type: PackageEntitlement["type"];
  sectionId?: string;
  selectedLessonIds?: string[];
  freeLessonIds?: string[];
  raw?: CreateEntitlementRequest;
  /**
   * Admin vừa CHỌN LẠI phạm vi bằng bộ chọn phần/bài (không phải dòng đọc-về-để-nguyên). Khi cờ này
   * bật, `selectedLessonIds` là ý muốn TƯỜNG MINH: rỗng = cấp trọn phần, có id = chỉ mấy bài đó.
   * Dòng KHÔNG có cờ giữ nguyên hành vi cũ (ladder lấy lại từ `raw`) — không đụng gói admin không sửa.
   */
  scopeEdited?: boolean;
}

/** PackageView.entitlement → body gửi lại BE; bỏ null/id (BE nhận undefined, không nhận null). */
export function entitlementToRequest(entitlement: PackageEntitlement): CreateEntitlementRequest {
  return {
    type: entitlement.type,
    ...(entitlement.sectionId ? { sectionId: entitlement.sectionId } : {}),
    ...(entitlement.lessonId ? { lessonId: entitlement.lessonId } : {}),
    ...(nonEmpty(entitlement.selectedLessonIds)
      ? { selectedLessonIds: entitlement.selectedLessonIds as string[] }
      : {}),
    ...(nonEmpty(entitlement.freeLessonIds)
      ? { freeLessonIds: entitlement.freeLessonIds as string[] }
      : {}),
    ...(nonEmpty(entitlement.selectedExerciseIds)
      ? { selectedExerciseIds: entitlement.selectedExerciseIds as string[] }
      : {}),
    ...(nonEmpty(entitlement.freeExerciseIds)
      ? { freeExerciseIds: entitlement.freeExerciseIds as string[] }
      : {}),
  };
}

export interface PackageFormValues {
  name: string;
  slug: string;
  salePrice?: number;
  originalPrice?: number;
  sortOrder?: number;
  defaultPackage?: boolean;
  entitlements?: PackageEntitlementFormValues[];
  /** Challenge được cấp riêng cho gói (BE selectedExerciseIds). */
  challengeIds?: string[];
  /** Challenge mở miễn phí dù chưa mua (BE freeExerciseIds). */
  freeChallengeIds?: string[];
}

function nonEmpty(ids: string[] | null | undefined): string[] | undefined {
  return ids && ids.length > 0 ? ids : undefined;
}

/**
 * Field BE có nhưng editor CHƯA quản (không có ô nhập nào): giữ nguyên từ bản gốc đọc về (`raw`).
 * Bắt buộc vì PATCH gói xoá sạch entitlement rồi insert lại (PackageService.updatePackage), nên bất
 * kỳ field nào không gửi lại là MẤT quyền của học viên đã mua — im lặng.
 * - `lessonId` (số ít): AccessResolver case LESSON vẫn đọc trước khi cộng selectedLessonIds.
 * - `selectedExerciseIds` / `freeExerciseIds`: quyền bài tập; freeExerciseIds còn là teaser cấp
 *   quyền cả khi chưa mua.
 * Chỉ giữ khi admin KHÔNG đổi loại dòng — đổi loại là chủ ý định nghĩa lại phạm vi.
 */
export function preservedEntitlementFields(
  entitlement: PackageEntitlementFormValues
): Partial<CreateEntitlementRequest> {
  const raw = entitlement.raw;
  if (!raw || raw.type !== entitlement.type) return {};
  return {
    ...(raw.lessonId ? { lessonId: raw.lessonId } : {}),
    ...(nonEmpty(raw.selectedExerciseIds) ? { selectedExerciseIds: raw.selectedExerciseIds } : {}),
    ...(nonEmpty(raw.freeExerciseIds) ? { freeExerciseIds: raw.freeExerciseIds } : {}),
  };
}

/**
 * Subset "ladder" của entitlement PART: cùng một phần, mỗi gói chọn subset bài khác nhau
 * (vd Phần 1 = FREE 4 bài ⊊ PREMIUM 13 bài). AccessResolver ưu tiên `selectedLessonIds`; CHỈ khi nó
 * rỗng mới cấp CẢ PHẦN theo `sectionId`. Editor chưa cho sửa subset này nên phải gửi lại nguyên bản,
 * nếu không: admin sửa mỗi cái tên gói → gói FREE bỗng cấp trọn phần (rò rỉ nội dung trả phí).
 * Bỏ subset khi admin đổi sang section khác — id bài cũ không còn thuộc phạm vi mới.
 */
export function preservedPartLadder(entitlement: PackageEntitlementFormValues): string[] | undefined {
  const raw = entitlement.raw;
  if (!raw || raw.type !== "PART") return undefined;
  if ((raw.sectionId ?? undefined) !== (entitlement.sectionId ?? undefined)) return undefined;
  return nonEmpty(raw.selectedLessonIds);
}

/**
 * Dòng form → `CreateEntitlementRequest`. Chỉ gửi field ứng với `type` (COURSE không gửi field phạm
 * vi nào, PART gửi sectionId, LESSON gửi selectedLessonIds) để BE không hiểu nhầm phạm vi gói (và để
 * không dính COURSE_VALIDATION), CỘNG các field editor chưa quản được lấy
 * lại từ `raw`. Entitlement EXERCISE editor chưa quản được nên gửi lại nguyên bản gốc — PATCH ghi đè
 * cả mảng, không giữ lại là MẤT quyền của gói.
 */
export function buildEntitlementPayload(
  entitlement: PackageEntitlementFormValues
): CreateEntitlementRequest {
  if (entitlement.type === "EXERCISE") {
    return { ...entitlement.raw, type: "EXERCISE" };
  }
  const free = nonEmpty(entitlement.freeLessonIds);
  if (entitlement.type === "COURSE") {
    // Trọn khoá: BE TỪ CHỐI (COURSE_VALIDATION) nếu kèm sectionId/lessonId/selected*Ids, và chính
    // các field đó là thứ phải KHÔNG gửi — gửi nhầm type khác (vd LESSON rỗng) là gói mất sạch quyền.
    // freeExerciseIds là teaser bài tập, editor chưa quản → giữ lại từ bản gốc (chỉ khi admin không
    // đổi loại dòng, cùng quy ước preservedEntitlementFields). selectedExerciseIds/lessonId CỐ Ý bỏ:
    // BE từ chối chúng trên COURSE, mà COURSE vốn đã cấp trọn khoá nên không mất quyền gì.
    const rawFreeExercises =
      entitlement.raw?.type === "COURSE" ? nonEmpty(entitlement.raw.freeExerciseIds) : undefined;
    return {
      type: "COURSE",
      ...(free ? { freeLessonIds: free } : {}),
      ...(rawFreeExercises ? { freeExerciseIds: rawFreeExercises } : {}),
    };
  }
  const preserved = preservedEntitlementFields(entitlement);
  if (entitlement.type === "PART") {
    // Dòng admin vừa chọn lại phạm vi: `selectedLessonIds` là ý muốn tường minh (rỗng = trọn phần).
    // Dòng còn lại: giữ nguyên ladder đọc về từ `raw` như trước.
    const ladder = entitlement.scopeEdited
      ? nonEmpty(entitlement.selectedLessonIds)
      : preservedPartLadder(entitlement);
    return {
      type: "PART",
      ...(entitlement.sectionId ? { sectionId: entitlement.sectionId } : {}),
      ...(ladder ? { selectedLessonIds: ladder } : {}),
      ...(free ? { freeLessonIds: free } : {}),
      ...preserved,
    };
  }
  return {
    type: "LESSON",
    ...(nonEmpty(entitlement.selectedLessonIds)
      ? { selectedLessonIds: entitlement.selectedLessonIds! }
      : {}),
    ...(free ? { freeLessonIds: free } : {}),
    ...preserved,
  };
}

export function buildPackagePayload(values: PackageFormValues): CreatePackageRequest {
  const challengeIds = nonEmpty(values.challengeIds);
  const freeChallengeIds = nonEmpty(values.freeChallengeIds);
  const entitlements = (values.entitlements ?? [])
    .filter((row) => row.type !== "EXERCISE")
    .map(buildEntitlementPayload);
  if (challengeIds || freeChallengeIds) {
    entitlements.push({
      type: "EXERCISE",
      ...(challengeIds ? { selectedExerciseIds: challengeIds } : {}),
      ...(freeChallengeIds ? { freeExerciseIds: freeChallengeIds } : {}),
    });
  }
  return {
    name: values.name,
    slug: values.slug,
    ...(values.salePrice != null ? { salePrice: values.salePrice } : {}),
    ...(values.originalPrice != null ? { originalPrice: values.originalPrice } : {}),
    ...(values.sortOrder != null ? { sortOrder: values.sortOrder } : {}),
    ...(values.defaultPackage != null ? { defaultPackage: values.defaultPackage } : {}),
    entitlements,
  };
}

/** Gói đã "Ngừng bán" (soft archive của BE) — card của nó chỉ đọc. */
export function isPackageArchived(pkg: CoursePackage | undefined): boolean {
  return pkg?.status?.toUpperCase() === "ARCHIVED";
}

/**
 * `sortOrder` mặc định cho gói MỚI = max hiện có + 1 (`sortOrder` null coi là 0; khoá chưa có gói
 * nào → 0). Bỏ trống ô này thì payload không mang field, BE mặc định 0 — trùng gói "Trọn khoá"
 * (cũng 0) và thứ tự hiển thị trên trang bán thành tuỳ tiện.
 */
export function nextPackageSortOrder(packages: CoursePackage[] | undefined): number {
  const list = packages ?? [];
  if (list.length === 0) return 0;
  return Math.max(...list.map((p) => p.sortOrder ?? 0)) + 1;
}

/**
 * Gói của khoá (bản admin — gồm cả gói đã ngừng bán). Endpoint nằm dưới `/api/v1/courses/**` nên
 * dùng coreClient; `apiClient` sẽ ra `/api/v1/admin/courses/...` là path sai.
 */
export function useCoursePackages(courseId: string | undefined) {
  return useQuery<CoursePackage[], Error>({
    queryKey: coursesKeys.packages(courseId),
    queryFn: () =>
      coreClient.get(`/courses/${courseId}/packages/admin`).then((r) => r.data as CoursePackage[]),
    enabled: !!courseId,
  });
}

/** Invalidate cả danh sách gói lẫn chi tiết khoá sau mỗi thao tác ghi gói. */
function useInvalidatePackages(courseId: string | undefined) {
  const queryClientLocal = useQueryClient();
  return () => {
    queryClientLocal.invalidateQueries({ queryKey: coursesKeys.packages(courseId) });
    queryClientLocal.invalidateQueries({ queryKey: coursesKeys.detail(courseId) });
  };
}

export function useCreateCoursePackage(courseId: string | undefined) {
  const invalidate = useInvalidatePackages(courseId);
  return useMutation<CoursePackage, Error, CreatePackageRequest>({
    mutationFn: (body) =>
      coreClient.post(`/courses/${courseId}/packages`, body).then((r) => r.data as CoursePackage),
    onSuccess: invalidate,
    onError: handleAdminMutationError,
  });
}

export function useUpdateCoursePackage(courseId: string | undefined) {
  const invalidate = useInvalidatePackages(courseId);
  return useMutation<CoursePackage, Error, { packageId: string; body: UpdatePackageRequest }>({
    mutationFn: ({ packageId, body }) =>
      coreClient
        .patch(`/courses/${courseId}/packages/${packageId}`, body)
        .then((r) => r.data as CoursePackage),
    onSuccess: invalidate,
    onError: handleAdminMutationError,
  });
}

/** DELETE = ngừng bán (soft archive): gói rời trang bán, học viên đã mua vẫn giữ quyền. */
export function useArchiveCoursePackage(courseId: string | undefined) {
  const invalidate = useInvalidatePackages(courseId);
  return useMutation<void, Error, { packageId: string }>({
    mutationFn: ({ packageId }) =>
      coreClient.delete(`/courses/${courseId}/packages/${packageId}`).then(() => undefined),
    onSuccess: invalidate,
    onError: handleAdminMutationError,
  });
}

/**
 * Bật bán lại gói đã ngừng bán: PATCH với ĐÚNG `{ status: "ACTIVE" }`.
 * TUYỆT ĐỐI không kèm `entitlements` — `PackageService.updatePackage` xoá sạch entitlement rồi ghi
 * lại theo mảng gửi lên, và chỉ bỏ qua bước đó khi body KHÔNG có khoá `entitlements`. Gửi kèm mảng
 * (kể cả mảng lấy từ form) là rủi ro xoá quyền của học viên đã mua gói này — gói ARCHIVED vẫn cấp
 * quyền cho purchase cũ.
 */
export function useReactivateCoursePackage(courseId: string | undefined) {
  const invalidate = useInvalidatePackages(courseId);
  return useMutation<CoursePackage, Error, { packageId: string }>({
    mutationFn: ({ packageId }) =>
      coreClient
        .patch(`/courses/${courseId}/packages/${packageId}`, { status: "ACTIVE" })
        .then((r) => r.data as CoursePackage),
    onSuccess: invalidate,
    onError: handleAdminMutationError,
  });
}

/**
 * Cấp MỘT học viên vào khoá. `packageId` chỉ có nghĩa với khoá `saleMode = PACKAGE`: trên khoá bán
 * theo gói, một dòng enrollment KHÔNG cấp quyền nội dung nào (quyền nằm ở gói đã mua), nên cấp mà
 * không kèm gói thì học viên vẫn chỉ xem được bài học thử.
 */
export function useGrantCourseEnrollment(courseId: string | undefined) {
  return useMutation<void, Error, { userId: string; packageId?: string }>({
    mutationFn: ({ userId, packageId }) => {
      if (!courseId) throw new Error("Missing courseId");
      return apiClient
        .post(`/courses/${courseId}/enrollments`, {
          userId,
          ...(packageId ? { packageId } : {}),
        })
        .then(() => undefined);
    },
    onError: handleAdminMutationError,
  });
}

export function usePublishCourse(id: string | undefined) {
  const queryClientLocal = useQueryClient();
  return useMutation<CourseDetail, Error, { note?: string }>({
    mutationFn: () =>
      coreClient.post(`/courses/${id}/publish`).then((r) => r.data as CourseDetail),
    onSuccess: () => {
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.detail(id) });
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.lists() });
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.managed(id) });
    },
    onError: handleAdminMutationError,
  });
}

/**
 * Xoá khoá học (hard delete): DELETE /api/v1/admin/courses/{id} với body `{ reason }` (BE gác
 * requireReason — thiếu lý do → 400 ADMIN_REASON_REQUIRED). Nguy hiểm + không hoàn tác → phải qua
 * DeleteConfirmModal (thu lý do). Alternative an toàn hơn là Gỡ xuất bản (unpublish → DRAFT).
 */
/**
 * course-review-workflow — admin DUYỆT khoá giảng viên gửi lên.
 *
 * <p>Duyệt CHÍNH LÀ publish, nên dùng lại {@code POST /courses/{id}/publish} thay vì thêm một
 * đường thứ hai làm cùng việc; BE tự ghi reviewed_by/reviewed_at và xoá review_note. Khác
 * {@link usePublishCourse} ở chỗ nhận id theo từng lần gọi (danh sách nhiều khoá) chứ không buộc
 * vào một id lúc dựng hook.
 */
export function useApproveCourse() {
  const queryClientLocal = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await coreClient.post(`/courses/${id}/publish`);
    },
    onSuccess: () => {
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.lists() });
    },
    onError: handleAdminMutationError,
  });
}

/**
 * course-review-workflow — admin TRẢ LẠI khoá cho giảng viên sửa, kèm lý do bắt buộc.
 * BE `POST /courses/{id}/reject-review` gác leaf `course.review` (V392, ADMIN + ADMIN_ACADEMIC).
 */
export function useRejectCourseReview() {
  const queryClientLocal = useQueryClient();
  return useMutation<void, Error, { id: string; note: string }>({
    mutationFn: async ({ id, note }) => {
      await coreClient.post(`/courses/${id}/reject-review`, { note });
    },
    onSuccess: () => {
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.lists() });
    },
    onError: handleAdminMutationError,
  });
}

export function useDeleteCourse() {
  const queryClientLocal = useQueryClient();
  return useMutation<void, Error, { id: string; reason: string }>({
    mutationFn: ({ id, reason }) =>
      apiClient.delete(`/courses/${id}`, { data: { reason } }).then(() => undefined),
    onSuccess: () => {
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.lists() });
    },
    onError: handleAdminMutationError,
  });
}

export function useUnpublishCourse(id: string | undefined) {
  const queryClientLocal = useQueryClient();
  return useMutation<CourseDetail, Error, { reason: string }>({
    mutationFn: (values) =>
      apiClient.post(`/courses/${id}/unpublish`, values).then((r) => r.data as CourseDetail),
    onSuccess: () => {
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.detail(id) });
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.lists() });
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.managed(id) });
    },
    onError: handleAdminMutationError,
  });
}

// ===========================================================================
// EXP kỹ năng của khoá học — change `admin-course-skill-exp` (FE) trên hợp đồng
// `course-skill-exp` (FTES-AOS-Backend).
//
// Ba endpoint, TẤT CẢ qua `coreClient` (base `/api/v1`) vì danh mục nhóm kỹ năng nằm ở
// `/career/**` (KHÔNG dưới `/admin`) — dùng một client cho cả ba, route admin viết đủ `/admin/...`:
//   GET  /career/skill-categories
//   GET  /admin/courses/{courseId}/skill-exp
//   PUT  /admin/courses/{courseId}/skill-exp            (replace-set, source=MANUAL)
//   POST /admin/courses/{courseId}/skill-exp/evaluate   (gửi syllabus → AI chấm, BE lưu luôn)
//
// DTO khớp `SkillExpDtos` của BE (đã đọc bản implement):
//   CategoryView       { slug, label, sortOrder }
//   AllocationView     { categorySlug, categoryLabel, exp, rationale, source }   ← GET / PUT trả mảng
//   ReplaceAllocationBody { items: [{ categorySlug, exp, rationale }] }          ← PUT nhận, key `items`
//   EvaluateResult     { items, ignoredSlugs, clampedSlugs }                     ← POST evaluate trả
// Việc đọc vẫn đi qua `normalize*` (chịu được mảng trần lẫn payload bọc) vì đây là hai repo tách
// nhau, nhưng khoá GHI thì phải ĐÚNG `items` — sai key là BE 400 "items không được thiếu".
//
// Ràng buộc BE bắt buộc phản chiếu ở FE (`CourseSkillExpService`):
//   - `exp` ∈ [1, 1000]; ngoài khoảng → 400 khi PUT, bị kẹp + báo `clampedSlugs` khi AI chấm.
//   - slug phải CÓ trong danh mục và KHÔNG lặp, nếu không PUT trả 400.
//   - evaluate KHÔNG bao giờ "replace bằng rỗng": AI trả rác ⇒ 502 CAREER_SKILL_EXP_AI_EMPTY và
//     phân bổ cũ nguyên vẹn (@Transactional rollback).
// ===========================================================================

/** Nguồn của một dòng phân bổ: AI chấm hay người sửa tay. */
export type SkillExpSource = "AI" | "MANUAL";

/** Một nhóm kỹ năng trong danh mục `career.skill_categories`. */
export interface SkillCategory {
  slug: string;
  label: string;
  sortOrder?: number;
}

/** Một dòng phân bổ EXP của khoá: nhóm kỹ năng ← bao nhiêu EXP, vì sao. */
export interface CourseSkillExpRow {
  categorySlug: string;
  /** Nhãn nhóm do BE trả kèm (AllocationView.categoryLabel) — dùng khi danh mục chưa/không tải được. */
  categoryLabel?: string;
  /** EXP TOÀN KHOÁ (học xong 100% mới nhận đủ) — không phải điểm mỗi mốc. */
  exp: number;
  rationale: string;
  source?: SkillExpSource;
}

/** Khoảng EXP BE chấp nhận cho MỘT nhóm (`CourseSkillExpService.MIN/MAX_EXP_PER_CATEGORY`). */
export const MIN_SKILL_EXP = 1;
export const MAX_SKILL_EXP = 1000;

/** Body POST .../skill-exp/evaluate (`EvaluateBody`; `model` để BE tự chọn nên không gửi). */
export interface SkillExpEvaluateRequest {
  syllabus: string;
}

/** Body PUT .../skill-exp — replace-set (`ReplaceAllocationBody`), khoá PHẢI là `items`. */
export interface SkillExpSaveRequest {
  items: Array<{ categorySlug: string; exp: number; rationale: string | null }>;
}

/**
 * Kết quả evaluate (`EvaluateResult`). `ignoredSlugs`/`clampedSlugs` là phần BE cố tình báo lại
 * "AI đã bịa/nói quá cái gì" — phải hiện cho admin, không được nuốt.
 */
export interface SkillExpEvaluateResult {
  rows: CourseSkillExpRow[];
  ignoredSlugs: string[];
  clampedSlugs: string[];
}

/** Mốc tiến độ BE trả EXP (BE `course-skill-exp` task 3.2). */
export const SKILL_EXP_MILESTONES = [30, 50, 80, 100] as const;

/** Một mốc trả EXP: cộng thêm bao nhiêu, và tới mốc đó đã nhận tổng bao nhiêu. */
export interface SkillExpMilestone {
  percent: number;
  award: number;
  cumulative: number;
}

/** Lôi mảng ra khỏi payload dù BE trả mảng trần hay bọc trong một khoá quen thuộc. */
function unwrapList(raw: unknown, keys: string[]): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object") {
    for (const key of keys) {
      const value = (raw as Record<string, unknown>)[key];
      if (Array.isArray(value)) return value;
    }
  }
  return [];
}

function readString(row: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function readNumber(row: Record<string, unknown>, keys: string[]): number {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }
  return 0;
}

/**
 * Payload danh mục → `SkillCategory[]`: bỏ mục thiếu slug, khử trùng slug, sắp theo `sortOrder`
 * rồi `label` (BE hứa "stable display order" nhưng FE không được phụ thuộc thứ tự trên dây).
 */
export function normalizeSkillCategories(raw: unknown): SkillCategory[] {
  const seen = new Set<string>();
  const out: SkillCategory[] = [];
  for (const item of unwrapList(raw, ["items", "categories", "content", "data"])) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const slug = readString(row, ["slug", "categorySlug", "code", "key"]);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    const hasOrder = ["sortOrder", "order", "displayOrder"].some(
      (k) => row[k] !== undefined && row[k] !== null
    );
    out.push({
      slug,
      label: readString(row, ["label", "name", "title", "displayName"]) || slug,
      ...(hasOrder ? { sortOrder: readNumber(row, ["sortOrder", "order", "displayOrder"]) } : {}),
    });
  }
  return out.sort((a, b) => {
    const oa = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
    const ob = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
    if (oa !== ob) return oa - ob;
    return a.label.localeCompare(b.label, "vi");
  });
}

/**
 * Payload phân bổ → `CourseSkillExpRow[]`. Bỏ dòng không có slug (không sửa được, không lưu lại
 * được), ép EXP về số nguyên ≥ 0, khử trùng nhóm (GIỮ BẢN GHI ĐẦU — BE có UNIQUE
 * (course_id, category_id) nên trùng chỉ xảy ra khi AI trả lặp).
 */
export function normalizeSkillExpRows(raw: unknown): CourseSkillExpRow[] {
  const seen = new Set<string>();
  const out: CourseSkillExpRow[] = [];
  for (const item of unwrapList(raw, ["items", "allocations", "entries", "content", "data"])) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const categorySlug = readString(row, ["categorySlug", "category", "slug", "categoryCode"]);
    if (!categorySlug || seen.has(categorySlug)) continue;
    seen.add(categorySlug);
    const exp = Math.max(0, Math.floor(readNumber(row, ["exp", "expAmount", "amount", "value"])));
    const source = readString(row, ["source"]).toUpperCase();
    const categoryLabel = readString(row, ["categoryLabel", "label"]);
    out.push({
      categorySlug,
      ...(categoryLabel ? { categoryLabel } : {}),
      exp,
      rationale: readString(row, ["rationale", "reason", "note", "explanation"]),
      ...(source === "AI" || source === "MANUAL" ? { source: source as SkillExpSource } : {}),
    });
  }
  return out;
}

/** Danh sách chuỗi cảnh báo của evaluate (`ignoredSlugs` / `clampedSlugs`) — bỏ mục rỗng. */
function readStringList(raw: unknown, key: string): string[] {
  if (!raw || typeof raw !== "object") return [];
  const value = (raw as Record<string, unknown>)[key];
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string" && v.trim() !== "");
}

/** `EvaluateResult` → phân bổ đã lưu + phần AI bịa (slug lạ) / bị kẹp giá trị. */
export function normalizeEvaluateResult(raw: unknown): SkillExpEvaluateResult {
  return {
    rows: normalizeSkillExpRows(raw),
    ignoredSlugs: readStringList(raw, "ignoredSlugs"),
    clampedSlugs: readStringList(raw, "clampedSlugs"),
  };
}

/**
 * Bộ dòng đang sửa → body PUT (replace-set). Khoá `items` là BẮT BUỘC (BE `ReplaceAllocationBody`;
 * gửi sai tên ⇒ 400 "items không được thiếu"). Bỏ dòng chưa chọn nhóm hoặc EXP ≤ 0 (DB CHECK
 * `exp_amount > 0`), trim lý do, lý do rỗng → `null` thay vì chuỗi rỗng.
 */
export function toSkillExpPayload(rows: CourseSkillExpRow[]): SkillExpSaveRequest {
  const seen = new Set<string>();
  const items: SkillExpSaveRequest["items"] = [];
  for (const row of rows) {
    const categorySlug = row.categorySlug?.trim();
    if (!categorySlug || seen.has(categorySlug)) continue;
    const exp = Math.floor(row.exp);
    if (!Number.isFinite(exp) || exp <= 0) continue;
    seen.add(categorySlug);
    const rationale = row.rationale?.trim() ?? "";
    items.push({ categorySlug, exp, rationale: rationale || null });
  }
  return { items };
}

/**
 * Lỗi chặn LƯU, viết bằng tiếng Việt cho người dùng. Rỗng = lưu được (kể cả bộ 0 dòng — đó là
 * "khoá này không cấp EXP kỹ năng", replace-set hợp lệ).
 *
 * Phản chiếu ĐÚNG những gì `CourseSkillExpService.replaceManual` sẽ từ chối bằng 400 (EXP ngoài
 * [1..1000], nhóm lặp, nhóm không có trong danh mục) để người dùng thấy lỗi TẠI CHỖ thay vì ăn
 * một notification lỗi server sau khi bấm Lưu. Danh mục rỗng (chưa tải xong / tải hỏng) thì KHÔNG
 * kết luận "nhóm không tồn tại" — sẽ chặn oan mọi dòng.
 */
export function validateSkillExpRows(
  rows: CourseSkillExpRow[],
  categories: SkillCategory[] = []
): string[] {
  const labelOf = (slug: string) =>
    categories.find((c) => c.slug === slug)?.label ?? slug;
  const errors: string[] = [];
  const seen = new Set<string>();
  const duplicated = new Set<string>();
  let missingCategory = false;
  for (const row of rows) {
    const slug = row.categorySlug?.trim();
    if (!slug) {
      missingCategory = true;
      continue;
    }
    if (seen.has(slug)) duplicated.add(slug);
    seen.add(slug);
    if (
      !Number.isFinite(row.exp) ||
      !Number.isInteger(row.exp) ||
      row.exp < MIN_SKILL_EXP ||
      row.exp > MAX_SKILL_EXP
    ) {
      errors.push(
        `Nhóm "${labelOf(slug)}": EXP phải là số nguyên trong khoảng ${MIN_SKILL_EXP}–${MAX_SKILL_EXP}.`
      );
    }
    if (categories.length > 0 && !categories.some((c) => c.slug === slug)) {
      errors.push(`Nhóm "${slug}" không có trong danh mục — chọn lại nhóm khác hoặc xoá dòng này.`);
    }
  }
  if (missingCategory) errors.push("Có dòng chưa chọn nhóm kỹ năng.");
  for (const slug of duplicated) {
    errors.push(`Nhóm "${labelOf(slug)}" bị lặp — mỗi nhóm chỉ được một dòng.`);
  }
  return errors;
}

/**
 * Chia EXP toàn khoá ra 4 mốc 30/50/80/100% ĐÚNG như BE cộng (change `course-skill-exp` task 3.3):
 * làm tròn XUỐNG ở từng mốc, mốc 100% lấy phần dư ⇒ tổng 4 phần luôn bằng đúng `exp`, không hụt
 * vì làm tròn. Hiển thị để tác giả thấy con số mình nhập được trả ra làm sao.
 */
export function milestoneBreakdown(exp: number): SkillExpMilestone[] {
  const total = Number.isFinite(exp) ? Math.max(0, Math.floor(exp)) : 0;
  let previous = 0;
  return SKILL_EXP_MILESTONES.map((percent) => {
    const cumulative = percent >= 100 ? total : Math.floor((total * percent) / 100);
    const award = cumulative - previous;
    previous = cumulative;
    return { percent, award, cumulative };
  });
}

/** Nhóm còn chọn được cho một dòng: chưa dùng ở dòng khác (+ giữ nhóm của chính dòng đang sửa). */
export function availableCategoryOptions(
  categories: SkillCategory[],
  rows: CourseSkillExpRow[],
  currentSlug?: string
): Array<{ value: string; label: string }> {
  const used = new Set(
    rows.map((r) => r.categorySlug).filter((slug) => !!slug && slug !== currentSlug)
  );
  return categories
    .filter((c) => !used.has(c.slug))
    .map((c) => ({ value: c.slug, label: c.label }));
}

/**
 * Hai bộ dòng có LƯU RA CÙNG MỘT THỨ không — so trên payload đã chuẩn hoá (không phải trên
 * mảng thô) nên đổi thứ tự dòng, thừa khoảng trắng ở lý do, hay dòng EXP = 0 (bị payload bỏ)
 * đều không bị coi là "đã sửa". Dùng để tắt nút Lưu khi chưa có gì đổi.
 */
export function rowsEqual(a: CourseSkillExpRow[], b: CourseSkillExpRow[]): boolean {
  const key = (rows: CourseSkillExpRow[]) =>
    JSON.stringify(
      [...toSkillExpPayload(rows).items].sort((x, y) =>
        x.categorySlug.localeCompare(y.categorySlug)
      )
    );
  return key(a) === key(b);
}

/** Danh mục nhóm kỹ năng — dùng chung mọi khoá, ít đổi nên giữ cache lâu. */
export function useSkillCategories() {
  return useQuery<SkillCategory[], Error>({
    queryKey: coursesKeys.skillCategories(),
    queryFn: () =>
      coreClient.get("/career/skill-categories").then((r) => normalizeSkillCategories(r.data)),
    staleTime: 10 * 60 * 1000,
  });
}

/** Phân bổ EXP kỹ năng đang lưu của một khoá. */
export function useCourseSkillExp(courseId: string | undefined) {
  return useQuery<CourseSkillExpRow[], Error>({
    queryKey: coursesKeys.skillExp(courseId),
    queryFn: () =>
      coreClient
        .get(`/admin/courses/${courseId}/skill-exp`)
        .then((r) => normalizeSkillExpRows(r.data)),
    enabled: !!courseId,
  });
}

/**
 * Gửi syllabus cho AI chấm. REQUEST/RESPONSE THẲNG — KHÔNG phải job async như `useAiJobPolling`:
 * BE gọi ai-service ngay trong request (change `course-skill-exp` task 2.1), không có JobRef để
 * poll. Kết quả được BE lưu luôn (source=AI) nên phải invalidate cache GET.
 *
 * Lỗi (AI hỏng / không với tới / AI trả rác ⇒ 502 CAREER_SKILL_EXP_AI_EMPTY) ném ra ngoài để tab
 * hiện lý do; BE rollback nên phân bổ đang có nguyên vẹn, và tab cũng KHÔNG được tự làm trắng bảng.
 */
export function useEvaluateCourseSkillExp(courseId: string | undefined) {
  const queryClientLocal = useQueryClient();
  return useMutation<SkillExpEvaluateResult, Error, SkillExpEvaluateRequest>({
    mutationFn: (body) => {
      if (!courseId) throw new Error("Missing courseId");
      return coreClient
        .post(`/admin/courses/${courseId}/skill-exp/evaluate`, body)
        .then((r) => normalizeEvaluateResult(r.data));
    },
    onSuccess: () => {
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.skillExp(courseId) });
    },
    onError: handleAdminMutationError,
  });
}

/**
 * Lưu tay cả bộ phân bổ (replace-set). PUT có thể trả 204 không body → `normalizeSkillExpRows`
 * cho mảng rỗng; ĐỪNG coi đó là "đã xoá hết", nguồn sự thật sau khi lưu là lượt refetch của
 * `useCourseSkillExp` do invalidate ở đây kích hoạt.
 */
export function useSaveCourseSkillExp(courseId: string | undefined) {
  const queryClientLocal = useQueryClient();
  return useMutation<CourseSkillExpRow[], Error, CourseSkillExpRow[]>({
    mutationFn: (rows) => {
      if (!courseId) throw new Error("Missing courseId");
      return coreClient
        .put(`/admin/courses/${courseId}/skill-exp`, toSkillExpPayload(rows))
        .then((r) => normalizeSkillExpRows(r.data));
    },
    onSuccess: () => {
      queryClientLocal.invalidateQueries({ queryKey: coursesKeys.skillExp(courseId) });
    },
    onError: handleAdminMutationError,
  });
}
