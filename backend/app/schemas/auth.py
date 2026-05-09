from pydantic import BaseModel, Field


class UserSummary(BaseModel):
    id: int
    name: str
    phone: str
    role: str
    department: str | None = None


class LoginRequest(BaseModel):
    phone: str = Field(min_length=11, max_length=20)
    password: str = Field(min_length=6, max_length=50)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserSummary
