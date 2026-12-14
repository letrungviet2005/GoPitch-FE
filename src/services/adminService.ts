import type { EditorClub } from "../types/clubEditor";
import apiClient from "./apiClient";
import type { BillResponseDTO } from "../types/api";

export interface PaginationMeta {
  page: number;
  pageSize: number;
  pages: number;
  total: number;
}

export interface PaginatedResponse<T> {
  meta: PaginationMeta;
  result: T[];
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  active: boolean;
  point: number;
  streakCount?: number;
  createdAt?: string;
  role?: {
    id: number;
    name: string;
  };
}

export interface AdminRole {
  id: number;
  name: string;
  description?: string;
  active: boolean;
  permissions?: string[];
}

export interface AdminPermission {
  id: number;
  name: string;
  apiPath: string;
  method: string;
  module: string;
}

export interface PermissionPayload {
  id?: number;
  name: string;
  apiPath: string;
  method: string;
  module: string;
}

export interface CreateAdminUserPayload {
  name: string;
  email: string;
  password: string;
  roleId: number;
  active?: boolean;
  point?: number;
}

export interface UpdateAdminUserPayload {
  name?: string;
  email?: string;
  roleId?: number;
  active?: boolean;
  point?: number;
}

export interface RolePayload {
  name: string;
  description?: string;
  active?: boolean;
  permissionIds?: number[];
}

export interface OwnerClub {
  id: number;
  name: string;
  address: string;
  active: boolean;
  pitches?: { id: number; name: string; active: boolean }[];
  phoneNumber?: string;
  imageAvatar?: string;
}

export interface RevenueSummary {
  total: number;
  count: number;
  paidCount: number;
}

export interface DashboardMetrics {
  users: number;
  clubs: number;
  activeClubs?: number;
  bills: number;
  revenue: number;
  pendingModeration?: number;
  activeHolds?: number;
  paidOrders?: number;
  conflictOrders?: number;
}

export interface AdminOrderSlot {
  calendarId: number;
  pitchName: string;
  startTime: string;
  endTime: string;
  price: number;
}

export interface AdminPaymentOrder {
  orderCode: number;
  state: string;
  amount: number;
  billId?: number | null;
  createdAt?: string;
  expiresAt?: string;
  checkoutUrl?: string | null;
  refundReference?: string | null;
  refundedAt?: string | null;
  clubId?: number | null;
  clubName: string;
  customerName: string;
  customerEmail: string;
  slots: AdminOrderSlot[];
}

/** Doanh thu của một CLB trong khoảng ngày. */
export interface ClubRevenue {
  clubId: number;
  clubName: string;
  total: number;
  count: number;
  paidCount: number;
}

/** Doanh thu gom theo từng chủ sân. */
export interface OwnerRevenue {
  ownerId: number;
  ownerName: string;
  ownerEmail: string;
  clubCount: number;
  total: number;
  count: number;
  paidCount: number;
  clubs: ClubRevenue[];
}

/** Kết quả phân tích doanh thu toàn hệ thống. */
export interface RevenueAnalysis {
  owners: OwnerRevenue[];
  daily: Record<string, number>;
  total: number;
  paidCount: number;
  count: number;
  from: string;
  to: string;
}

/** Một dòng giao dịch trong báo cáo vận hành. */
export interface ReportTransaction {
  id: number;
  club: string;
  amount: number;
  paid: boolean;
  date: string;
  slots: { pitch: string; start: string; end: string }[];
}

export interface OperationsReport {
  transactions: ReportTransaction[];
  daily: Record<string, number>;
  total: number;
  paidCount: number;
  conflicts: { orderCode: number; amount: number; state: string }[];
}

export async function getAdminUsers(params: {
  page?: number;
  size?: number;
  sort?: string;
} = {}) {
  const { data } = await apiClient.get<PaginatedResponse<AdminUser>>(
    "/admin/users",
    { params },
  );
  return data;
}

export async function setAdminUserActive(id: number, active: boolean) {
  const { data } = await apiClient.patch<AdminUser>(
    `/admin/users/${id}/active`,
    null,
    { params: { active } },
  );
  return data;
}

export async function createAdminUser(payload: CreateAdminUserPayload) {
  const { data } = await apiClient.post<AdminUser>("/admin/users", payload);
  return data;
}

export async function updateAdminUser(
  id: number,
  payload: UpdateAdminUserPayload,
) {
  const { data } = await apiClient.put<AdminUser>(`/admin/users/${id}`, payload);
  return data;
}

export async function getAdminRoles(params: {
  page?: number;
  size?: number;
  sort?: string;
} = {}) {
  const { data } = await apiClient.get<PaginatedResponse<AdminRole>>(
    "/admin/roles",
    { params },
  );
  return data;
}

export async function createAdminRole(payload: RolePayload) {
  const { data } = await apiClient.post<AdminRole>("/admin/roles", payload);
  return data;
}

export async function updateAdminRole(id: number, payload: RolePayload) {
  const { data } = await apiClient.put<AdminRole>(`/admin/roles/${id}`, payload);
  return data;
}

export async function deleteAdminRole(id: number) {
  await apiClient.delete(`/admin/roles/${id}`);
}

export async function getAdminPermissions(params: {
  page?: number;
  size?: number;
  sort?: string;
} = {}) {
  const { data } = await apiClient.get<PaginatedResponse<AdminPermission>>(
    "/admin/permissions",
    { params },
  );
  return data;
}

export async function createAdminPermission(payload: PermissionPayload) {
  const { data } = await apiClient.post<AdminPermission>(
    "/admin/permissions",
    payload,
  );
  return data;
}

export async function updateAdminPermission(payload: PermissionPayload) {
  const { data } = await apiClient.put<AdminPermission>(
    "/admin/permissions",
    payload,
  );
  return data;
}

export async function deleteAdminPermission(id: number) {
  await apiClient.delete(`/admin/permissions/${id}`);
}

export async function getDashboardMetrics() {
  const { data } = await apiClient.get<DashboardMetrics>(
    "/admin/dashboard/metrics",
  );
  return data;
}

export async function getOwnerClubs(params: {
  page?: number;
  size?: number;
  name?: string;
  sort?: string;
} = {}) {
  const { data } = await apiClient.get<PaginatedResponse<OwnerClub>>(
    "/owner/clubs",
    { params },
  );
  return data;
}

export async function createOwnerClub(payload: unknown) {
  const { data } = await apiClient.post<OwnerClub>("/owner/clubs", payload);
  return data;
}

export async function getOwnerClub(id: string | number) {
  const { data } = await apiClient.get<EditorClub>(`/owner/clubs/${id}`);
  return data;
}

export async function updateOwnerClub(id: string | number, payload: unknown) {
  const { data } = await apiClient.put<OwnerClub>(`/owner/clubs/${id}`, payload);
  return data;
}

export async function deleteOwnerClub(id: string | number) {
  await apiClient.delete(`/owner/clubs/${id}`);
}

export async function getRevenueSummary() {
  const { data } = await apiClient.get<RevenueSummary>("/admin/revenue/summary");
  return data;
}

export async function getRevenueTransactions(params: {
  page?: number;
  size?: number;
  sort?: string;
} = {}) {
  const { data } = await apiClient.get<PaginatedResponse<BillResponseDTO>>(
    "/admin/revenue/transactions",
    { params },
  );
  return data;
}

/**
 * Phân tích doanh thu theo từng chủ sân.
 *
 * Chỉ ADMIN gọi được. Khoảng ngày tối đa một năm; hai ngày bỏ trống thì
 * BE lấy mặc định 30 ngày gần nhất.
 */
export async function getRevenueAnalysis(params: {
  from?: string;
  to?: string;
} = {}) {
  const { data } = await apiClient.get<RevenueAnalysis>(
    "/admin/revenue/by-owner",
    { params },
  );
  return data;
}

/** Báo cáo vận hành: giao dịch, doanh thu theo ngày và đơn xung đột. */
export async function getOperationsReport(params: {
  from: string;
  to: string;
}) {
  const { data } = await apiClient.get<OperationsReport>(
    "/owner/operations/report",
    { params },
  );
  return data;
}

export async function getAdminOrders(params: {
  state?: string;
  search?: string;
} = {}) {
  const { data } = await apiClient.get<AdminPaymentOrder[]>(
    "/owner/operations/orders",
    { params },
  );
  return Array.isArray(data) ? data : [];
}

export async function cancelAdminOrder(orderCode: number) {
  const { data } = await apiClient.post(
    `/owner/operations/orders/${orderCode}/cancel`,
  );
  return data;
}

export async function refundAdminOrder(orderCode: number, refundReference: string) {
  const { data } = await apiClient.post(
    `/owner/operations/orders/${orderCode}/refund`,
    { refundReference },
  );
  return data;
}
