/**
 * API sözleşmesi tipleri — backend Pydantic şemalarıyla birebir eşleşir.
 * Bir alan backend'de değişirse burada da güncellenmelidir.
 */

export type Role = "admin" | "guest";
export type Status = "yapilacak" | "bitmis";

export interface SessionUser {
  id: number;
  username: string;
  role: Role;
  display_name: string;
}

export interface SessionResponse {
  user: SessionUser;
}

export interface SetupStatus {
  needs_setup: boolean;
  show_user_list: boolean;
}

export interface LoginAccount {
  id: number | null;
  username: string;
  display_name: string;
  role: Role;
  requires_password: boolean;
}

export interface LoginAccountsResponse {
  accounts: LoginAccount[];
  show_user_list: boolean;
}

export interface ApprovalStatus {
  active: boolean;
  approved_by: string | null;
  seconds_left: number;
}

export interface ProductionItem {
  id: number;
  model_name: string;
  quantity: number;
  second_quality_count: number;
  defect_rate: number;
  status: Status;
  created_date: string;
  completed_date: string | null;
  created_by_user_id: number;
  created_by_name: string;
  updated_by_user_id: number | null;
  updated_by_name: string | null;
  updated_date: string | null;
}

export interface ProductionListResponse {
  items: ProductionItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface ProductionCreatePayload {
  model_name: string;
  quantity: number;
  second_quality_count: number;
  status?: Status;
}

export interface ProductionUpdatePayload {
  model_name?: string;
  quantity?: number;
  second_quality_count?: number;
}

export interface HistoryEntry {
  id: number;
  change_type: string;
  previous_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  changed_date: string;
  changed_by_name: string;
  model_name_snapshot: string;
}

export interface Note {
  id: number;
  note_text: string;
  is_completed: boolean;
  created_date: string;
  created_by_name: string;
  updated_by_name: string | null;
  updated_date: string | null;
}

export interface NoteListResponse {
  items: Note[];
}

export interface SummaryStats {
  total_production: number;
  total_second_quality: number;
  defect_rate: number;
  today_production: number;
  today_second_quality: number;
  pending_count: number;
  completed_count: number;
  pending_quantity: number;
}

export interface ScatterPoint {
  id: number;
  model_name: string;
  quantity: number;
  second_quality_count: number;
  defect_rate: number;
  day: string;
  status: Status;
}

export interface ScatterResponse {
  points: ScatterPoint[];
  days: string[];
}

export interface DailyReport {
  day: string;
  tab: "created" | "completed";
  total_quantity: number;
  total_second_quality: number;
  items: ProductionItem[];
}

export interface ItemReport {
  id: number;
  model_name: string;
  quantity: number;
  second_quality_count: number;
  defect_rate: number;
  status: Status;
  created_date: string;
  completed_date: string | null;
  created_by_name: string;
  updated_by_name: string | null;
  is_completed_today: boolean;
}

export interface AdminListItem {
  id: number;
  username: string;
  display_name: string;
  is_active: boolean;
  is_current: boolean;
  created_date: string;
  can_delete: boolean;
}

export interface AdminListResponse {
  items: AdminListItem[];
  active_count: number;
}
