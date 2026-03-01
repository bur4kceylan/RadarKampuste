# Kampüs Etkinlik Radarı

Üniversite kampüsündeki etkinlikleri keşfetmek, harita üzerinde görmek, filtrelemek, katılmak ve organizatörle mesajlaşmak için geliştirilen mobil uygulama + API.

## Özellikler
- Etkinlik listeleme, arama, kategori ve tarih aralığı filtreleme
- Harita üzerinde etkinlikler
- Etkinliğe katıl / ayrıl
- Hatırlatıcı (web bildirimleri + mobil bildirim)
- Organizator ile mesajlaşma (Socket.io destekli)
- Profil güncelleme ve profil fotoğrafı

## Teknolojiler
- **Mobil:** React Native (Expo)
- **Backend:** Node.js + Express
- **Veritabanı:** MongoDB
- **Gerçek zamanlı:** Socket.io
- **Harita:** Leaflet + OpenStreetMap (Google Maps yönlendirme linki)

## Kurulum

### 1) Backend
```bash
cd backend
npm install
```

`.env` oluştur:
```
MONGODB_URI=mongodb+srv://...
JWT_SECRET=supersecret
PORT=5000
```

Çalıştır:
```bash
npm run dev
```

### 2) Mobil (Expo)
```bash
cd mobile
npm install
```

Yerel ağda gerçek cihaz için `mobile/.env`:
```
EXPO_PUBLIC_API_BASE_URL=http://<PC_IP>:5000
```

Çalıştır:
```bash
npx expo start --clear
```

## Android APK (Expo EAS)
```bash
cd mobile
npx eas login
npx eas build -p android --profile preview
```
Build tamamlanınca EAS bir APK linki verir.

## Notlar
- Harita üzerinde konum seçimi kampüs sınırları içinde yapılır.
- Google Maps API entegre değildir; sadece yönlendirme linki kullanılır.

## Klasör Yapısı
```
backend/   Node.js + Express API
mobile/    React Native (Expo)
```

