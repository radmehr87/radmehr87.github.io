"""Fixed identifiers. Prices, minimums and contact details live in the database (admin panel)."""
SCENTS = {
    "sedr": "سدرِ یخ‌زده",
    "gerdu": "گردوی دودی",
    "sandal": "صندلِ آرام",
    "balut": "بلوطِ باران",
    "undecided": "هنوز انتخاب نکرده‌ام",
}
PACKS = {"hamrah": "همراه", "neshan": "نشان", "yadegar": "یادگار"}
TIMING = {
    "nowruz": "پیش از نوروز",
    "month": "تا یک ماه دیگر",
    "season": "تا سه ماه دیگر",
    "flexible": "زمان مشخصی ندارم",
}
STATUSES = {
    "new": "ثبت شد",
    "reviewing": "در حال بررسی",
    "sample": "هماهنگی نمونه",
    "quoted": "پیش‌فاکتور صادر شد",
    "production": "در حال ساخت",
    "delivered": "تحویل شد",
    "cancelled": "لغو شد",
}
DEFAULT_SETTINGS = {
    "packs": {k: {"price": None, "min_qty": None} for k in PACKS},
    "contact": {"phone": "", "email": "", "address": ""},
}
