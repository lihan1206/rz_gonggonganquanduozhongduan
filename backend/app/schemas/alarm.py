from datetime import datetime

from pydantic import BaseModel, Field


class AlarmAttachmentRead(BaseModel):
    id: int
    original_name: str
    url: str


class AlarmUpdate(BaseModel):
    status: str
    assignee_id: int | None = None
    handler_note: str | None = Field(default=None, max_length=500)


class AlarmRead(BaseModel):
    id: int
    title: str
    alarm_type: str
    description: str
    location: str
    reporter_phone: str
    status: str
    creator_name: str
    assignee_name: str | None = None
    handler_note: str | None = None
    created_at: datetime
    updated_at: datetime
    attachments: list[AlarmAttachmentRead]


class AlarmListResponse(BaseModel):
    items: list[AlarmRead]
    total: int
    page: int
    page_size: int


class AlarmStats(BaseModel):
    total: int
    pending: int
    processing: int
    resolved: int
    closed: int


class AlarmTrendPoint(BaseModel):
    date: str
    count: int


class AlarmTypeStat(BaseModel):
    alarm_type: str
    count: int


class PriorityAlarm(BaseModel):
    id: int
    title: str
    status: str
    alarm_type: str
    location: str
    created_at: datetime
    priority_score: int


class AssigneeLoad(BaseModel):
    name: str
    department: str | None = None
    processing_count: int
    resolved_count: int


class AlarmDashboard(BaseModel):
    stats: AlarmStats
    recent_alarms: list[AlarmRead]
    daily_trend: list[AlarmTrendPoint]
    type_distribution: list[AlarmTypeStat]
    priority_queue: list[PriorityAlarm]
    assignee_load: list[AssigneeLoad]
