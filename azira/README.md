# آذیرا

سایت هدیهٔ سازمانی با عطرهای چوبی. فرانت بدون مرحلهٔ build (HTML، CSS و JavaScript) و بک‌اند FastAPI با SQLite.

- نسخهٔ چوبی: https://radmehr87.github.io/azira/
- نسخهٔ رنگی: https://radmehr87.github.io/azira/atr/ (پوشهٔ `atr`)
- پیگیری درخواست: `track.html`
- پنل مدیریت: `admin.html`

## اجرا روی کامپیوتر

```bash
cd azira/backend
python -m venv venv && source venv/bin/activate    # ویندوز: venv\Scripts\activate
pip install -r requirements.txt
python -m app.set_password                          # تعیین رمز پنل
uvicorn app.main:app --port 8000
```

سایت در `http://localhost:8000` و مستندات API در `http://localhost:8000/api/docs` باز می‌شود.

## اجرا روی سرور با Docker

```bash
cd azira
docker build -f backend/Dockerfile -t azira .
docker run -d --name azira --restart unless-stopped -p 127.0.0.1:8000:8000 -v azira-data:/data azira
docker exec -it azira python -m app.set_password
```

جلوی آن یک وب‌سرور با HTTPS (Nginx یا Caddy) بگذارید که سربرگ `X-Forwarded-For` را خودش بازنویسی کند. در این حالت سایت و API روی یک دامنه‌اند و `assets/js/config.js` تغییری نمی‌خواهد. از پوشهٔ `/data` پشتیبان بگیرید.

## GitHub Pages

این سرویس پایتون اجرا نمی‌کند. نشانی API برای نسخهٔ Pages در `assets/js/config.js` نوشته شده و فعلاً به یک سرور آزمایشی با نشانی موقت وصل است.

## تنظیمات

| متغیر | کاربرد |
| --- | --- |
| `AZIRA_DB` | مسیر پایگاه داده |
| `AZIRA_ORIGINS` | دامنه‌هایی که از بیرون به API وصل می‌شوند، با ویرگول |
| `AZIRA_OWNER_UID` | فقط پشت دروازه‌ای که `X-Sender-Uid` را خودش تأیید می‌کند؛ در غیر این صورت خالی بماند |

قیمت، حداقل تعداد و اطلاعات تماس از پنل مدیریت عوض می‌شود.

## تست

```bash
cd azira/backend && pip install -r requirements-dev.txt && pytest
```

فونت‌ها: Markazi Text، Vazirmatn، Alexandria و Noto Nastaliq Urdu، همه با مجوز SIL OFL. در نسخهٔ رنگی عکس گل زعفران اثر Merve Safa از [Pexels](https://www.pexels.com/photo/saffron-flowers-crocus-sativus-14411011/) است. عکس برش تنهٔ درخت (`log*.webp`) اثر Benhur Emmanuel از [Pexels](https://www.pexels.com/photo/top-view-of-a-cut-down-tree-11714202/) است (استفادهٔ تجاری آزاد؛ رنگ و پس‌زمینه‌اش تنظیم شده). بقیهٔ تصویرها با هوش مصنوعی ساخته شده‌اند.
