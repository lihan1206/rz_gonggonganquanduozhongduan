import enum
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class AlarmType(str, enum.Enum):
    fire = "fire"
    fight = "fight"
    fall = "fall"
    suspicious = "suspicious"
    medical = "medical"
    other = "other"


class AlarmStatus(str, enum.Enum):
    pending = "pending"
    processing = "processing"
    resolved = "resolved"
    closed = "closed"


class Alarm(Base):
    __tablename__ = "alarms"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(120))
    alarm_type: Mapped[AlarmType] = mapped_column(Enum(AlarmType))
    description: Mapped[str] = mapped_column(Text)
    location: Mapped[str] = mapped_column(String(255))
    reporter_phone: Mapped[str] = mapped_column(String(20))
    status: Mapped[AlarmStatus] = mapped_column(Enum(AlarmStatus), default=AlarmStatus.pending)
    creator_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    assignee_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    handler_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())

    creator = relationship("User", back_populates="alarms_created", foreign_keys=[creator_id])
    assignee = relationship("User", back_populates="alarms_assigned", foreign_keys=[assignee_id])
    attachments = relationship(
        "AlarmAttachment",
        back_populates="alarm",
        cascade="all, delete-orphan",
        order_by="AlarmAttachment.id.desc()",
    )


class AlarmAttachment(Base):
    __tablename__ = "alarm_attachments"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    alarm_id: Mapped[int] = mapped_column(ForeignKey("alarms.id"))
    original_name: Mapped[str] = mapped_column(String(255))
    stored_name: Mapped[str] = mapped_column(String(255), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    alarm = relationship("Alarm", back_populates="attachments")
