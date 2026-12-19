from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr, field_validator


class LoginRequest(BaseModel):
    email: EmailStr = Field(max_length=320)
    password: SecretStr = Field(min_length=1, max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        return value.strip().lower() if isinstance(value, str) else value


class SignupRequest(LoginRequest):
    password: SecretStr = Field(min_length=12, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_at: datetime


class ErrorResponse(BaseModel):
    detail: str


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class WithSkills(Input):
    skills: list[Annotated[str, Field(min_length=1, max_length=60, pattern="^[^,]+$")]] = Field(
        default_factory=list, max_length=30
    )

    @field_validator("skills")
    @classmethod
    def unique_skills(cls, skills: list[str]) -> list[str]:
        unique = {}
        for skill in skills:
            unique.setdefault(skill.casefold(), skill)
        return list(unique.values())


class PursuitWrite(WithSkills):
    name: str = Field(min_length=1, max_length=120)
    objective: str = Field(default="", max_length=2000)
    status: Literal["active", "paused", "completed", "archived"] = "active"


class PursuitResponse(PursuitWrite):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime
