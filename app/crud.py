from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Measurement, Profile, ProfileOwner, User
from app.schemas import MeasurementWrite, ProfileWrite


def save_changes(db: Session):
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Операция нарушает связи или ограничения данных. "
            "Перед удалением профиля удалите его измерения.",
        ) from None


def owned_profiles(db: Session):
    return select(ProfileOwner.profile_id).where(ProfileOwner.user_id == db.info["user_id"])


def get_profile(db: Session, profile_id: int):
    profile = db.scalar(select(Profile).where(Profile.id == profile_id, Profile.id.in_(owned_profiles(db))))
    if profile is None:
        raise HTTPException(status_code=404, detail="Профиль не найден")
    return profile


def list_profiles(db: Session, offset: int, limit: int):
    return db.scalars(select(Profile).where(Profile.id.in_(owned_profiles(db))).order_by(Profile.id).offset(offset).limit(limit)).all()


def create_profile(db: Session, data: ProfileWrite):
    profile = Profile(name=data.name)
    db.add(profile)
    db.flush()
    db.add(ProfileOwner(profile_id=profile.id, user_id=db.info["user_id"]))
    save_changes(db)
    db.refresh(profile)
    return profile


def get_or_create_journal_profile(db: Session) -> Profile:
    # Первый запрос удерживает блокировку строки владельца до фиксации профиля.
    db.scalar(select(User.id).where(User.id == db.info["user_id"]).with_for_update())
    profiles = list_profiles(db, 0, 1)
    if profiles:
        return profiles[0]
    return create_profile(db, ProfileWrite(name="Личный профиль"))


def update_profile(db: Session, profile_id: int, data: ProfileWrite):
    profile = get_profile(db, profile_id)
    profile.name = data.name
    save_changes(db)
    db.refresh(profile)
    return profile


def delete_profile(db: Session, profile_id: int):
    profile = get_profile(db, profile_id)
    db.delete(profile)
    save_changes(db)


def get_measurement(db: Session, measurement_id: int, profile_id=None):
    measurement = db.scalar(select(Measurement).where(Measurement.id == measurement_id,
                                                   Measurement.profile_id.in_(owned_profiles(db))))
    if measurement is None or (profile_id is not None and measurement.profile_id != profile_id):
        raise HTTPException(status_code=404, detail="Измерение не найдено")
    return measurement


def list_measurements(db: Session, profile_id, measurement_type, offset: int, limit: int):
    query = select(Measurement).where(Measurement.profile_id.in_(owned_profiles(db)))
    if profile_id is not None:
        get_profile(db, profile_id)
        query = query.where(Measurement.profile_id == profile_id)
    if measurement_type is not None:
        query = query.where(Measurement.type == measurement_type)
    query = query.order_by(Measurement.measured_at.desc(), Measurement.id.desc())
    return db.scalars(query.offset(offset).limit(limit)).all()


def create_measurement(db: Session, data: MeasurementWrite):
    get_profile(db, data.profile_id)
    measurement = Measurement(**data.model_dump())
    db.add(measurement)
    save_changes(db)
    db.refresh(measurement)
    return measurement


def update_measurement(db: Session, measurement_id: int, data: MeasurementWrite, profile_id=None):
    measurement = get_measurement(db, measurement_id, profile_id)
    get_profile(db, data.profile_id)
    # PUT полностью заменяет поля, в том числе очищает старые поля давления.
    for field, value in data.model_dump().items():
        setattr(measurement, field, value)
    save_changes(db)
    db.refresh(measurement)
    return measurement


def delete_measurement(db: Session, measurement_id: int, profile_id=None):
    measurement = get_measurement(db, measurement_id, profile_id)
    db.delete(measurement)
    save_changes(db)
