export type UserInfo = {
  id: number;
  name: string;
  phone: string;
  role: "admin" | "citizen";
  department?: string | null;
};

export type AlarmAttachment = {
  id: number;
  original_name: string;
  url: string;
};

export type AlarmItem = {
  id: number;
  title: string;
  alarm_type: string;
  description: string;
  location: string;
  reporter_phone: string;
  status: string;
  creator_name: string;
  assignee_name?: string | null;
  handler_note?: string | null;
  created_at: string;
  updated_at: string;
  attachments: AlarmAttachment[];
};

export type AlarmListResponse = {
  items: AlarmItem[];
  total: number;
  page: number;
  page_size: number;
};

export type DashboardData = {
  stats: {
    total: number;
    pending: number;
    processing: number;
    resolved: number;
    closed: number;
  };
  recent_alarms: AlarmItem[];
  daily_trend: { date: string; count: number }[];
  type_distribution: { alarm_type: string; count: number }[];
  priority_queue: {
    id: number;
    title: string;
    status: string;
    alarm_type: string;
    location: string;
    created_at: string;
    priority_score: number;
  }[];
  assignee_load: {
    name: string;
    department?: string | null;
    processing_count: number;
    resolved_count: number;
  }[];
};

export type NotificationItem = {
  id: number;
  alarm_id?: number | null;
  title: string;
  content: string;
  notification_type: string;
  is_read: boolean;
  created_at: string;
};

export type NotificationResponse = {
  unread_count: number;
  items: NotificationItem[];
};

export type UserDirectoryItem = {
  id: number;
  name: string;
  phone: string;
  role: "admin" | "citizen";
  department?: string | null;
};

export type UserOverview = {
  total_users: number;
  admin_count: number;
  citizen_count: number;
  workload_rank: {
    id: number;
    name: string;
    phone: string;
    department?: string | null;
    processing_count: number;
    resolved_count: number;
    assigned_total: number;
  }[];
  recent_users: UserDirectoryItem[];
};
