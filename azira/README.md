# آذیرا

فروشگاه عطر آذیرا و دو نسخهٔ آزمایشی قبلی. فرانت بدون مرحلهٔ build (HTML، CSS و JavaScript) و بک‌اند FastAPI با SQLite.

- **فروشگاه: https://radmehr87.github.io/azira/shop/** (پوشهٔ `shop`، پنل: `shop/admin.html`)
- نسخهٔ چوبی: https://radmehr87.github.io/azira/
- تالار عطرهای خارجی: https://radmehr87.github.io/azira/atr/ (پوشهٔ `atr`)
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

قیمت، موجودی، عکس محصول‌ها و اطلاعات تماس از پنل عوض می‌شود. عکس‌هایی که از پنل می‌فرستید کنار پایگاه داده در پوشهٔ `media` می‌مانند؛ از آن هم پشتیبان بگیرید.

## فهرست محصول‌ها

`backend/app/products.json` فهرست اولیهٔ عطرها و دسته‌هاست و فقط بار اول وارد پایگاه داده می‌شود؛ بعد از آن همه چیز از پنل عوض می‌شود. `shop/products.json` نسخهٔ پشتیبان همان فهرست برای وقتی است که سرور در دسترس نیست. دو نوع «اقتصادی» و «ویژه» در کد `eco` و `vip` هستند.

## تست

```bash
cd azira/backend && pip install -r requirements-dev.txt && pytest
```

فونت‌ها: Markazi Text، Vazirmatn، Noto Kufi Arabic و Marcellus، همه با مجوز SIL OFL. عکس محصول‌های فروشگاه و صحنه‌های تالار با هوش مصنوعی از روی شکل بطری‌های واقعی بازسازی شده‌اند؛ نام و نشان برندها متعلق به صاحبانشان است. عکس برش تنهٔ درخت (`log*.webp`) اثر Benhur Emmanuel از [Pexels](https://www.pexels.com/photo/top-view-of-a-cut-down-tree-11714202/) است (استفادهٔ تجاری آزاد؛ رنگ و پس‌زمینه‌اش تنظیم شده). بقیهٔ تصویرها با هوش مصنوعی ساخته شده‌اند.
