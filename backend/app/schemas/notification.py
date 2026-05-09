from datetime import datetime

from pydantic import BaseModel


class NotificationRead(BaseModel):
    id: int
    alarm_id: int | None = None
    title: str
    content: str
    notification_type: str
    is_read: bool
    created_at: datetime


class NotificationListResponse(BaseModel):
    unread_count: int
    items: list[NotificationRead]
