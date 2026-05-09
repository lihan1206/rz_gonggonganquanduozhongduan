from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Notification, NotificationType, User, UserRole


def create_notification(
    db: Session,
    *,
    user_id: int,
    title: str,
    content: str,
    notification_type: NotificationType,
    alarm_id: int | None = None,
) -> None:
    db.add(
        Notification(
            user_id=user_id,
            alarm_id=alarm_id,
            title=title,
            content=content,
            notification_type=notification_type,
        )
    )


def notify_admins_for_new_alarm(db: Session, *, alarm_id: int, creator_name: str, title: str) -> None:
    admins = db.scalars(select(User).where(User.role == UserRole.admin)).all()
    for admin in admins:
        create_notification(
            db,
            user_id=admin.id,
            alarm_id=alarm_id,
            title="收到新的报警单",
            content=f"{creator_name} 提交了报警“{title}”，请及时查看并安排处置。",
            notification_type=NotificationType.new_alarm,
        )


def notify_alarm_updated(
    db: Session,
    *,
    alarm_id: int,
    creator_id: int,
    updater_name: str,
    title: str,
    status_label: str,
    assignee_id: int | None,
) -> None:
    create_notification(
        db,
        user_id=creator_id,
        alarm_id=alarm_id,
        title="报警状态已更新",
        content=f"{updater_name} 已将报警“{title}”更新为“{status_label}”。",
        notification_type=NotificationType.status_changed,
    )
    if assignee_id and assignee_id != creator_id:
        create_notification(
            db,
            user_id=assignee_id,
            alarm_id=alarm_id,
            title="收到新的处置指派",
            content=f"你已被指派处理报警“{title}”，当前状态为“{status_label}”。",
            notification_type=NotificationType.assignment,
        )


def unread_count_for_user(db: Session, user_id: int) -> int:
    return db.scalar(
        select(func.count(Notification.id)).where(
            Notification.user_id == user_id, Notification.is_read.is_(False)
        )
    ) or 0
