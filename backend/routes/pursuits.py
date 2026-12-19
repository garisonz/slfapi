from uuid import UUID

from fastapi import APIRouter, HTTPException, Response, status
from sqlalchemy import select

from auth import CurrentUser
from database import Db
from models import Pursuit
from schemas import PursuitResponse, PursuitWrite

router = APIRouter(prefix="/api/v1/pursuits", tags=["pursuits"])


def owned_pursuit(pursuit_id: UUID, user_id: UUID, db: Db) -> Pursuit:
    pursuit = db.scalar(select(Pursuit).where(Pursuit.id == pursuit_id, Pursuit.user_id == user_id))
    if pursuit is None:
        raise HTTPException(status_code=404, detail="Pursuit not found")
    return pursuit


@router.get("", response_model=list[PursuitResponse])
def list_pursuits(user: CurrentUser, db: Db):
    return db.scalars(
        select(Pursuit)
        .where(Pursuit.user_id == user.id)
        .order_by(Pursuit.created_at.desc(), Pursuit.id.desc())
    ).all()


@router.post("", response_model=PursuitResponse, status_code=status.HTTP_201_CREATED)
def create_pursuit(payload: PursuitWrite, user: CurrentUser, db: Db):
    pursuit = Pursuit(user_id=user.id, **payload.model_dump())
    db.add(pursuit)
    db.commit()
    return pursuit


@router.get("/{pursuit_id}", response_model=PursuitResponse)
def read_pursuit(pursuit_id: UUID, user: CurrentUser, db: Db):
    return owned_pursuit(pursuit_id, user.id, db)


@router.put("/{pursuit_id}", response_model=PursuitResponse)
def update_pursuit(pursuit_id: UUID, payload: PursuitWrite, user: CurrentUser, db: Db):
    pursuit = owned_pursuit(pursuit_id, user.id, db)
    for field, value in payload.model_dump().items():
        setattr(pursuit, field, value)
    db.commit()
    return pursuit


@router.delete("/{pursuit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_pursuit(pursuit_id: UUID, user: CurrentUser, db: Db):
    pursuit = owned_pursuit(pursuit_id, user.id, db)
    db.delete(pursuit)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
