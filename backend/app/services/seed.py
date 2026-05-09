import logging
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_password_hash
from app.models import Alarm, AlarmAttachment, AlarmStatus, AlarmType, User, UserRole

logger = logging.getLogger(__name__)


def seed_database(db: Session) -> None:
    existing_admin = db.scalar(select(User).where(User.phone == "13800000000"))
    if existing_admin:
        return

    admin = User(
        name="值班管理员",
        phone="13800000000",
        password_hash=get_password_hash("123456"),
        role=UserRole.admin,
        department="指挥中心",
    )
    citizen = User(
        name="社区网格员",
        phone="13900000000",
        password_hash=get_password_hash("123456"),
        role=UserRole.citizen,
        department="东城网格站",
    )
    responder = User(
        name="联动处置员",
        phone="13700000000",
        password_hash=get_password_hash("123456"),
        role=UserRole.admin,
        department="应急响应组",
    )
    db.add_all([admin, citizen, responder])
    db.flush()

    alarms = [
        Alarm(
            title="学校门口疑似斗殴",
            alarm_type=AlarmType.fight,
            description="群众反映学校南门附近有多人争执推搡，现场聚集人数较多。",
            location="和平路实验中学南门",
            reporter_phone="13900000000",
            status=AlarmStatus.processing,
            creator_id=citizen.id,
            assignee_id=admin.id,
            handler_note="已通知巡逻人员到场核查。",
        ),
        Alarm(
            title="老年人摔倒求助",
            alarm_type=AlarmType.fall,
            description="公园东入口有老人摔倒，意识清醒，需要医疗协助。",
            location="人民公园东入口",
            reporter_phone="13900000000",
            status=AlarmStatus.pending,
            creator_id=citizen.id,
        ),
        Alarm(
            title="地下车库冒烟",
            alarm_type=AlarmType.fire,
            description="小区地下车库 B 区出现明显烟雾，疑似电动车充电引发。",
            location="安宁小区地下车库 B 区",
            reporter_phone="13900000000",
            status=AlarmStatus.resolved,
            creator_id=citizen.id,
            assignee_id=responder.id,
            handler_note="消防到场处置完成，现场已排烟。",
        ),
    ]
    db.add_all(alarms)
    db.flush()

    db.add(
        AlarmAttachment(
            alarm_id=alarms[0].id,
            original_name="现场照片示例.jpg",
            stored_name="seed-alarm-photo.jpg",
        )
    )

    upload_file = Path(get_settings().upload_dir) / "seed-alarm-photo.jpg"
    upload_file.parent.mkdir(parents=True, exist_ok=True)
    upload_file.write_text("示例附件内容", encoding="utf-8")

    db.commit()
    logger.info("示例数据初始化完成")
