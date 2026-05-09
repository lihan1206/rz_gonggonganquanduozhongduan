import logging
import shutil
import uuid
from datetime import date, datetime, timedelta
from io import BytesIO
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from sqlalchemy import Integer, desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, require_admin
from app.core.config import get_settings
from app.db.session import get_db
from app.models import Alarm, AlarmAttachment, AlarmStatus, AlarmType, User, UserRole
from app.schemas.alarm import (
    AssigneeLoad,
    AlarmDashboard,
    AlarmListResponse,
    AlarmRead,
    AlarmStats,
    AlarmTrendPoint,
    AlarmTypeStat,
    AlarmUpdate,
    PriorityAlarm,
)
from app.services.notifications import notify_admins_for_new_alarm, notify_alarm_updated

router = APIRouter(prefix="/alarms", tags=["报警"])
logger = logging.getLogger(__name__)

TYPE_LABELS = {
    "fire": "火灾险情",
    "fight": "治安纠纷",
    "fall": "摔倒求助",
    "suspicious": "可疑人员",
    "medical": "医疗急救",
    "other": "其他事件",
}

STATUS_LABELS = {
    "pending": "待处理",
    "processing": "处理中",
    "resolved": "已处理",
    "closed": "已关闭",
}


def calculate_priority_score(alarm: Alarm) -> int:
    score = 0
    if alarm.status == AlarmStatus.pending:
        score += 60
    elif alarm.status == AlarmStatus.processing:
        score += 35

    type_bonus = {
        AlarmType.fire: 30,
        AlarmType.medical: 25,
        AlarmType.fight: 20,
        AlarmType.fall: 18,
        AlarmType.suspicious: 15,
        AlarmType.other: 10,
    }
    score += type_bonus.get(alarm.alarm_type, 0)
    age_hours = max(0, int((datetime.now() - alarm.created_at).total_seconds() // 3600))
    score += min(age_hours * 3, 30)
    return score


def serialize_alarm(alarm: Alarm) -> AlarmRead:
    return AlarmRead(
        id=alarm.id,
        title=alarm.title,
        alarm_type=alarm.alarm_type.value,
        description=alarm.description,
        location=alarm.location,
        reporter_phone=alarm.reporter_phone,
        status=alarm.status.value,
        creator_name=alarm.creator.name,
        assignee_name=alarm.assignee.name if alarm.assignee else None,
        handler_note=alarm.handler_note,
        created_at=alarm.created_at,
        updated_at=alarm.updated_at,
        attachments=[
            {
                "id": item.id,
                "original_name": item.original_name,
                "url": f"/uploads/{item.stored_name}",
            }
            for item in alarm.attachments
        ],
    )


def ensure_alarm_type(value: str) -> AlarmType:
    try:
        return AlarmType(value)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="报警类型不合法") from exc


def ensure_alarm_status(value: str) -> AlarmStatus:
    try:
        return AlarmStatus(value)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="报警状态不合法") from exc


def apply_alarm_filters(query, *, current_user: User, alarm_type: str | None, status_value: str | None, keyword: str | None, start_date: date | None, end_date: date | None):
    if current_user.role.value != "admin":
        query = query.where(Alarm.creator_id == current_user.id)
    if alarm_type:
        query = query.where(Alarm.alarm_type == ensure_alarm_type(alarm_type))
    if status_value:
        query = query.where(Alarm.status == ensure_alarm_status(status_value))
    if keyword:
        like_value = f"%{keyword.strip()}%"
        query = query.where(
            Alarm.title.ilike(like_value)
            | Alarm.location.ilike(like_value)
            | Alarm.description.ilike(like_value)
        )
    if start_date:
        query = query.where(Alarm.created_at >= datetime.combine(start_date, datetime.min.time()))
    if end_date:
        query = query.where(Alarm.created_at < datetime.combine(end_date + timedelta(days=1), datetime.min.time()))
    return query


@router.get("", response_model=AlarmListResponse)
def list_alarms(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
    alarm_type: str | None = Query(default=None),
    status_value: str | None = Query(default=None, alias="status"),
    keyword: str | None = Query(default=None),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
) -> AlarmListResponse:
    base_query = apply_alarm_filters(
        select(Alarm),
        current_user=current_user,
        alarm_type=alarm_type,
        status_value=status_value,
        keyword=keyword,
        start_date=start_date,
        end_date=end_date,
    )
    total = db.scalar(select(func.count()).select_from(base_query.subquery())) or 0
    query = (
        base_query.options(joinedload(Alarm.creator), joinedload(Alarm.assignee), joinedload(Alarm.attachments))
        .order_by(desc(Alarm.created_at))
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    alarms = db.scalars(query).unique().all()
    return AlarmListResponse(items=[serialize_alarm(item) for item in alarms], total=total, page=page, page_size=page_size)


@router.get("/dashboard", response_model=AlarmDashboard)
def dashboard(_: User = Depends(require_admin), db: Session = Depends(get_db)) -> AlarmDashboard:
    total = db.scalar(select(func.count(Alarm.id))) or 0
    stats = AlarmStats(
        total=total,
        pending=db.scalar(select(func.count(Alarm.id)).where(Alarm.status == AlarmStatus.pending)) or 0,
        processing=db.scalar(select(func.count(Alarm.id)).where(Alarm.status == AlarmStatus.processing)) or 0,
        resolved=db.scalar(select(func.count(Alarm.id)).where(Alarm.status == AlarmStatus.resolved)) or 0,
        closed=db.scalar(select(func.count(Alarm.id)).where(Alarm.status == AlarmStatus.closed)) or 0,
    )
    recent = db.scalars(
        select(Alarm)
        .options(joinedload(Alarm.creator), joinedload(Alarm.assignee), joinedload(Alarm.attachments))
        .order_by(desc(Alarm.created_at))
        .limit(6)
    ).unique().all()

    start_day = date.today() - timedelta(days=6)
    trend_rows = db.execute(
        select(func.date(Alarm.created_at), func.count(Alarm.id))
        .where(Alarm.created_at >= datetime.combine(start_day, datetime.min.time()))
        .group_by(func.date(Alarm.created_at))
        .order_by(func.date(Alarm.created_at))
    ).all()
    trend_map = {str(item[0]): item[1] for item in trend_rows}
    daily_trend = [
        AlarmTrendPoint(date=str(start_day + timedelta(days=offset)), count=trend_map.get(str(start_day + timedelta(days=offset)), 0))
        for offset in range(7)
    ]

    type_rows = db.execute(
        select(Alarm.alarm_type, func.count(Alarm.id)).group_by(Alarm.alarm_type).order_by(desc(func.count(Alarm.id)))
    ).all()
    type_distribution = [
        AlarmTypeStat(alarm_type=item[0].value, count=item[1])
        for item in type_rows
    ]

    unresolved = db.scalars(
        select(Alarm)
        .options(joinedload(Alarm.creator), joinedload(Alarm.assignee), joinedload(Alarm.attachments))
        .where(Alarm.status.in_([AlarmStatus.pending, AlarmStatus.processing]))
        .order_by(desc(Alarm.created_at))
    ).unique().all()
    priority_queue = sorted(
        [
            PriorityAlarm(
                id=item.id,
                title=item.title,
                status=item.status.value,
                alarm_type=item.alarm_type.value,
                location=item.location,
                created_at=item.created_at,
                priority_score=calculate_priority_score(item),
            )
            for item in unresolved
        ],
        key=lambda item: item.priority_score,
        reverse=True,
    )[:6]

    assignee_rows = db.execute(
        select(
            User.name,
            User.department,
            func.sum((Alarm.status == AlarmStatus.processing).cast(Integer)).label("processing_count"),
            func.sum((Alarm.status == AlarmStatus.resolved).cast(Integer)).label("resolved_count"),
        )
        .select_from(User)
        .join(Alarm, Alarm.assignee_id == User.id, isouter=True)
        .where(User.role == UserRole.admin)
        .group_by(User.id, User.name, User.department)
        .order_by(desc("processing_count"), desc("resolved_count"), User.id.desc())
        .limit(6)
    ).all()

    return AlarmDashboard(
        stats=stats,
        recent_alarms=[serialize_alarm(item) for item in recent],
        daily_trend=daily_trend,
        type_distribution=type_distribution,
        priority_queue=priority_queue,
        assignee_load=[
            AssigneeLoad(
                name=row[0],
                department=row[1],
                processing_count=row[2] or 0,
                resolved_count=row[3] or 0,
            )
            for row in assignee_rows
        ],
    )


@router.get("/export")
def export_alarms(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    alarm_type: str | None = Query(default=None),
    status_value: str | None = Query(default=None, alias="status"),
    keyword: str | None = Query(default=None),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
):
    query = apply_alarm_filters(
        select(Alarm)
        .options(joinedload(Alarm.creator), joinedload(Alarm.assignee), joinedload(Alarm.attachments))
        .order_by(desc(Alarm.created_at)),
        current_user=current_user,
        alarm_type=alarm_type,
        status_value=status_value,
        keyword=keyword,
        start_date=start_date,
        end_date=end_date,
    )
    alarms = db.scalars(query).unique().all()

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "报警记录"
    sheet.append(["报警单号", "标题", "类型", "状态", "上报位置", "上报人", "联系电话", "处置人", "处置备注", "创建时间"])
    for item in alarms:
        sheet.append(
            [
                item.id,
                item.title,
                TYPE_LABELS[item.alarm_type.value],
                STATUS_LABELS[item.status.value],
                item.location,
                item.creator.name,
                item.reporter_phone,
                item.assignee.name if item.assignee else "",
                item.handler_note or "",
                item.created_at.strftime("%Y-%m-%d %H:%M:%S"),
            ]
        )

    buffer = BytesIO()
    workbook.save(buffer)
    buffer.seek(0)
    filename = f"报警记录导出_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{filename}"},
    )


@router.post("", response_model=AlarmRead, status_code=status.HTTP_201_CREATED)
def create_alarm(
    title: str = Form(...),
    alarm_type: str = Form(...),
    description: str = Form(...),
    location: str = Form(...),
    reporter_phone: str = Form(...),
    files: list[UploadFile] | None = File(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AlarmRead:
    alarm = Alarm(
        title=title,
        alarm_type=ensure_alarm_type(alarm_type),
        description=description,
        location=location,
        reporter_phone=reporter_phone,
        creator_id=current_user.id,
        status=AlarmStatus.pending,
    )
    db.add(alarm)
    db.flush()

    settings = get_settings()
    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)

    for upload in files or []:
        suffix = Path(upload.filename or "").suffix or ".dat"
        stored_name = f"{uuid.uuid4().hex}{suffix}"
        file_path = upload_dir / stored_name
        with file_path.open("wb") as buffer:
            shutil.copyfileobj(upload.file, buffer)
        db.add(
            AlarmAttachment(
                alarm_id=alarm.id,
                original_name=upload.filename or stored_name,
                stored_name=stored_name,
            )
        )

    notify_admins_for_new_alarm(db, alarm_id=alarm.id, creator_name=current_user.name, title=alarm.title)
    db.commit()
    created = db.scalar(
        select(Alarm)
        .options(joinedload(Alarm.creator), joinedload(Alarm.assignee), joinedload(Alarm.attachments))
        .where(Alarm.id == alarm.id)
    )
    logger.info("报警创建成功，报警单ID=%s，创建人=%s", alarm.id, current_user.name)
    return serialize_alarm(created)


@router.put("/{alarm_id}", response_model=AlarmRead)
def update_alarm(
    alarm_id: int,
    payload: AlarmUpdate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AlarmRead:
    alarm = db.scalar(
        select(Alarm)
        .options(joinedload(Alarm.creator), joinedload(Alarm.assignee), joinedload(Alarm.attachments))
        .where(Alarm.id == alarm_id)
    )
    if not alarm:
        raise HTTPException(status_code=404, detail="报警单不存在")

    alarm.status = ensure_alarm_status(payload.status)
    alarm.assignee_id = payload.assignee_id
    alarm.handler_note = payload.handler_note
    notify_alarm_updated(
        db,
        alarm_id=alarm.id,
        creator_id=alarm.creator_id,
        updater_name=current_user.name,
        title=alarm.title,
        status_label=STATUS_LABELS[alarm.status.value],
        assignee_id=payload.assignee_id,
    )
    db.commit()
    db.refresh(alarm)
    logger.info("报警单已更新，报警单ID=%s，状态=%s", alarm.id, alarm.status.value)
    return serialize_alarm(alarm)


@router.delete("/{alarm_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_alarm(
    alarm_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    alarm = db.scalar(
        select(Alarm)
        .options(joinedload(Alarm.attachments))
        .where(Alarm.id == alarm_id)
    )
    if not alarm:
        raise HTTPException(status_code=404, detail="报警单不存在")
    if current_user.role.value != "admin" and alarm.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="只能删除自己提交的报警单")

    upload_dir = Path(get_settings().upload_dir)
    for item in alarm.attachments:
        file_path = upload_dir / item.stored_name
        if file_path.exists():
            file_path.unlink()
    db.delete(alarm)
    db.commit()
    logger.info("报警单已删除，报警单ID=%s，操作者=%s", alarm_id, current_user.name)
