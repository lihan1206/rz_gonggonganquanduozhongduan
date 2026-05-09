from pydantic import BaseModel


class UserOption(BaseModel):
    id: int
    name: str
    phone: str
    role: str
    department: str | None = None


class UserWorkload(BaseModel):
    id: int
    name: str
    phone: str
    department: str | None = None
    processing_count: int
    resolved_count: int
    assigned_total: int


class UserOverview(BaseModel):
    total_users: int
    admin_count: int
    citizen_count: int
    workload_rank: list[UserWorkload]
    recent_users: list[UserOption]
