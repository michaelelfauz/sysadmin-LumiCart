# LumiCart Neo (Tugas Sekolah)

Web ecommerce futuristik dengan CRUD produk, keranjang, dan invoice PDF otomatis.
Semua data disimpan dalam file JSON di folder `data/`.

## Jalankan dengan Docker Compose

```bash
docker compose up --build
```

Buka http://localhost:8080 di browser.

## Jalankan dengan Python lokal

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```
