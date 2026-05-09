from fastapi import APIRouter, Depends
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import Notification, User
from app.schemas.notification import NotificationListResponse, NotificationRead
from app.services.notifications import unread_count_for_user

router = APIRouter(prefix="/notifications", tags=["通知"])


@router.get("", response_model=NotificationListResponse)
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationListResponse:
    items = db.scalars(
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(desc(Notification.created_at))
        .limit(10)
    ).all()
    return NotificationListResponse(
        unread_count=unread_count_for_user(db, current_user.id),
        items=[
            NotificationRead(
                id=item.id,
                alarm_id=item.alarm_id,
                title=item.title,
                content=item.content,
                notification_type=item.notification_type.value,
                is_read=item.is_read,
                created_at=item.created_at,
            )
            for item in items
        ],
    )


@router.post("/read-all")
def read_all_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    items = db.scalars(select(Notification).where(Notification.user_id == current_user.id, Notification.is_read.is_(False))).all()
    for item in items:
        item.is_read = True
    db.commit()
    return {"message": "通知已全部标记为已读"}
