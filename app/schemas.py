from datetime import datetime
from typing import Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, ValidationInfo, field_validator, model_validator


MeasurementType = Literal["pulse", "pressure", "temperature", "sugar", "weight"]


VALUE_LIMITS = {
    "pulse": (10, 350, "пульс", "уд/мин"),
    "temperature": (20, 50, "температуру", "°C"),
    "sugar": (0.1, 100, "сахар крови", "ммоль/л"),
    "weight": (0.2, 700, "вес", "кг"),
}


class ProfileWrite(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=100, pattern=r"^[^\x00]*$")


class ProfileRead(ProfileWrite):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class MeasurementFields(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    profile_id: int = Field(gt=0, le=2147483647, strict=True)
    type: MeasurementType
    measured_at: AwareDatetime
    value: float | None = Field(default=None, gt=0, allow_inf_nan=False, strict=True)
    systolic: int | None = Field(default=None, gt=0, le=2147483647, strict=True)
    diastolic: int | None = Field(default=None, gt=0, le=2147483647, strict=True)
    note: str = Field(default="", max_length=500, pattern=r"^[^\x00]*$")


class MeasurementWrite(MeasurementFields):
    @field_validator("value")
    @classmethod
    def check_value(cls, value: float | None, info: ValidationInfo):
        kind = info.data.get("type")
        if value is not None and kind in VALUE_LIMITS:
            low, high, label, unit = VALUE_LIMITS[kind]
            if not low <= value <= high:
                raise ValueError(f"Введите {label} от {low} до {high} {unit}")
            if kind == "pulse" and not value.is_integer():
                raise ValueError("Пульс должен быть целым положительным числом")
        return value

    @field_validator("systolic")
    @classmethod
    def check_systolic(cls, value: int | None):
        if value is not None and not 20 <= value <= 350:
            raise ValueError("Введите верхнее давление от 20 до 350 мм рт. ст.")
        return value

    @field_validator("diastolic")
    @classmethod
    def check_diastolic(cls, value: int | None, info: ValidationInfo):
        if value is not None:
            if not 10 <= value <= 250:
                raise ValueError("Введите нижнее давление от 10 до 250 мм рт. ст.")
            upper = info.data.get("systolic")
            if upper is not None and upper <= value:
                raise ValueError("Нижнее давление должно быть меньше верхнего")
        return value

    @model_validator(mode="after")
    def check_values(self):
        if self.type == "pressure":
            if self.systolic is None or self.diastolic is None:
                raise ValueError("Для давления укажите systolic и diastolic")
            if self.value is not None:
                raise ValueError("Для давления поле value должно отсутствовать или быть null")
        else:
            if self.value is None:
                raise ValueError("Для этого показателя укажите value")
            if self.systolic is not None or self.diastolic is not None:
                raise ValueError("Поля systolic и diastolic нужны только для давления")
        return self


class MeasurementRead(MeasurementFields):
    model_config = ConfigDict(from_attributes=True)

    id: int
