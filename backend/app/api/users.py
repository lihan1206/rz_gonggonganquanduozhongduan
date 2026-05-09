from fastapi import APIRouter, Depends
from sqlalchemy import case, desc, func, select
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.db.session import get_db
from app.models import Alarm, AlarmStatus, User, UserRole
from app.schemas.user import UserOption, UserOverview, UserWorkload

router = APIRouter(prefix="/users", tags=["用户"])


@router.get("/admins", response_model=list[UserOption])
def list_admins(_: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[UserOption]:
    admins = db.scalars(select(User).where(User.role == UserRole.admin).order_by(User.id.desc())).all()
    return [
        UserOption(
            id=user.id,
            name=user.name,
            phone=user.phone,
            role=user.role.value,
            department=user.department,
        )
        for user in admins
    ]


@router.get("/directory", response_model=list[UserOption])
def list_users(_: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[UserOption]:
    users = db.scalars(select(User).order_by(desc(User.created_at))).all()
    return [
        UserOption(
            id=user.id,
            name=user.name,
            phone=user.phone,
            role=user.role.value,
            department=user.department,
        )
        for user in users
    ]


@router.get("/overview", response_model=UserOverview)
def user_overview(_: User = Depends(require_admin), db: Session = Depends(get_db)) -> UserOverview:
    total_users = db.scalar(select(func.count(User.id))) or 0
    admin_count = db.scalar(select(func.count(User.id)).where(User.role == UserRole.admin)) or 0
    citizen_count = db.scalar(select(func.count(User.id)).where(User.role == UserRole.citizen)) or 0

    workload_rows = db.execute(
        select(
            User.id,
            User.name,
            User.phone,
            User.department,
            func.sum(case((Alarm.status == AlarmStatus.processing, 1), else_=0)).label("processing_count"),
            func.sum(case((Alarm.status == AlarmStatus.resolved, 1), else_=0)).label("resolved_count"),
            func.count(Alarm.id).label("assigned_total"),
        )
        .select_from(User)
        .join(Alarm, Alarm.assignee_id == User.id, isouter=True)
        .where(User.role == UserRole.admin)
        .group_by(User.id, User.name, User.phone, User.department)
        .order_by(desc("processing_count"), desc("resolved_count"), desc("assigned_total"), User.id.desc())
    ).all()

    recent_users = db.scalars(select(User).order_by(desc(User.created_at)).limit(6)).all()
    return UserOverview(
        total_users=total_users,
        admin_count=admin_count,
        citizen_count=citizen_count,
        workload_rank=[
            UserWorkload(
                id=row[0],
                name=row[1],
                phone=row[2],
                department=row[3],
                processing_count=row[4] or 0,
                resolved_count=row[5] or 0,
                assigned_total=row[6] or 0,
            )
            for row in workload_rows
        ],
        recent_users=[
            UserOption(
                id=user.id,
                name=user.name,
                phone=user.phone,
                role=user.role.value,
                department=user.department,
            )
            for user in recent_users
        ],
    )
