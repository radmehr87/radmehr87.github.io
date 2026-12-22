import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .catalog import EDITIONS, PACKS, PERFUMES, SCENTS, STATUSES, TIMING

DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")


def normalize_phone(value: str) -> str:
    phone = re.sub(r"[\s\-()]", "", value.translate(DIGITS))
    phone = re.sub(r"^(\+98|0098)", "0", phone)
    if not re.fullmatch(r"0[1-9]\d{9}", phone):
        raise ValueError("شماره را با کد شهر یا به شکل ۰۹۱۲۱۲۳۴۵۶۷ بنویسید.")
    return phone


class Clean(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class Item(Clean):
    scent: Literal[tuple(PERFUMES)]
    qty: int = Field(ge=1, le=100_000)


class NewRequest(Clean):
    org: str = Field(min_length=2, max_length=80)
    founded: int | None = Field(default=None, ge=1200, le=1500)
    contact: str = Field(min_length=2, max_length=80)
    phone: str = Field(max_length=30)
    email: str = Field(default="", max_length=120)
    city: str = Field(default="", max_length=60)
    pack: Literal[tuple(PACKS)]
    scent: Literal[tuple(SCENTS)] = "undecided"
    qty: int = Field(ge=1, le=100_000)
    timing: Literal[tuple(TIMING)] = "flexible"
    engraving: bool = False
    sample: bool = False
    note: str = Field(default="", max_length=1500)
    edition: Literal[tuple(EDITIONS)] = "wood"
    items: list[Item] = Field(default_factory=list, max_length=len(PERFUMES))  # several perfumes in one request
    website: str = Field(default="", max_length=200)  # honeypot: people never see this field

    @field_validator("phone")
    @classmethod
    def _phone(cls, v):
        return normalize_phone(v)

    @field_validator("email")
    @classmethod
    def _email(cls, v):
        if v and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]{2,}", v):
            raise ValueError("نشانی ایمیل کامل نیست.")
        return v


    @model_validator(mode="after")
    def _items(self):
        """With a list, the totals always come from the list."""
        if self.items:
            merged = {}
            for i in self.items:
                merged[i.scent] = merged.get(i.scent, 0) + i.qty
            self.items = [Item(scent=k, qty=v) for k, v in merged.items()]
            self.qty = sum(merged.values())
            self.scent = next(iter(merged)) if len(merged) == 1 else "mix"
        return self


class TrackQuery(Clean):
    code: str = Field(max_length=20)
    phone_last4: str = Field(max_length=8)

    @field_validator("code")
    @classmethod
    def _code(cls, v):
        return v.translate(DIGITS).upper().replace(" ", "")

    @field_validator("phone_last4")
    @classmethod
    def _last4(cls, v):
        v = v.translate(DIGITS)
        if not re.fullmatch(r"\d{4}", v):
            raise ValueError("چهار رقم آخر شماره را بنویسید.")
        return v


class Login(BaseModel):
    password: str = Field(max_length=200)


class NewPassword(BaseModel):
    password: str = Field(min_length=10, max_length=200)


class RequestPatch(Clean):
    status: Literal[tuple(STATUSES)] | None = None
    message: str = Field(default="", max_length=600)
    internal_note: str | None = Field(default=None, max_length=3000)


class PackSetting(Clean):
    price: int | None = Field(default=None, ge=1, le=10**10)
    min_qty: int | None = Field(default=None, ge=1, le=100_000)


class Contact(Clean):
    phone: str = Field(default="", max_length=40)
    email: str = Field(default="", max_length=120)
    address: str = Field(default="", max_length=200)


class Settings(Clean):
    packs: dict[Literal[tuple(PACKS)], PackSetting]
    contact: Contact
