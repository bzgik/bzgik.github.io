# BZG Kurye

- `kurye/` – kurye uygulaması (Harita, Paketler, Teslim edilenler, Hesabım)
- `yonetim/` – yönetim paneli (canlı harita, paketler, Excel yükleme, mesailer, ödemeler)
- `takip/` – müşteri "Paketim nerede?" sayfası (`/takip/?k=KOD`)
- `ortak/` – ortak görünüm ve yardımcılar

Veriler Google Apps Script üzerinden Google Tablosu'nda tutulur (`ortak/ortak.js` içindeki `BZG.API`).
