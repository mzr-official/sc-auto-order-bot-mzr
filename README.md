# 🤖 Telegram Auto Order Bot dengan QRIS

Bot Telegram lengkap untuk sistem penjualan otomatis dengan pembayaran QRIS, admin panel, dan sistem tanya-jawab.

## ✨ Fitur

- 📦 **Katalog Produk** - Kelola produk digital dengan harga dan stok
- 💳 **QRIS Payment** - Sistem pembayaran otomatis via QRIS
- 📸 **Bukti Transfer** - User upload bukti transfer
- ✅ **Admin Approval** - Admin approve/reject order dengan catatan
- 🎁 **Auto Delivery** - Pengiriman produk digital otomatis
- 💬 **Tanya Admin** - Sistem Q&A antara user dan admin
- 📊 **Order History** - Riwayat pesanan user
- 📱 **Admin Panel** - Interface lengkap untuk admin
- 📝 **Logging** - Pencatatan semua aktivitas admin

## 🚀 Installation

### Prerequisites
- Node.js v14 atau lebih tinggi
- Bot token dari @BotFather di Telegram

### Setup

1. **Clone repository:**
```bash
git clone https://github.com/mzr-official/sc-auto-order-bot-mzr.git
cd sc-auto-order-bot-mzr
```

2. **Install dependencies:**
```bash
npm install
```

3. **Setup .env:**
```bash
cp .env.example .env
```

4. **Edit .env dengan informasi bot Anda:**
```env
BOT_TOKEN=1234567890:ABCDEFGHIJKLMNOPQRSTuvwxyz
ADMIN_IDS=123456789,987654321
BOT_USERNAME=your_bot_username
NODE_ENV=development
DB_PATH=./data/bot.db
SESSION_FILE=./sessions.json
```

5. **Jalankan bot:**
```bash
npm start
```

## 📋 User Commands

- `/start` - Mulai bot
- `/menu` - Menu utama
- `/myorder` - Lihat pesanan saya
- `/ask` - Tanya admin
- `/help` - Bantuan

## ⚙️ Admin Commands

- `/admin` - Buka admin panel
- `/reply [user_id] [jawaban]` - Balas pertanyaan

## 🎯 Alur Belanja

1. User pilih produk dari menu
2. Masukkan data yang diperlukan
3. Bot tampilkan QRIS
4. User scan QRIS dan transfer
5. Upload bukti transfer
6. Admin menerima notifikasi
7. Admin approve/reject
8. Jika approve → produk dikirim otomatis
9. Jika reject → user dapat alasan

## 🖼️ Admin Setup

### Upload QRIS
1. Ketik `/admin`
2. Klik "🖼️ Ganti QRIS"
3. Kirim foto QRIS Anda
4. QRIS akan tampil saat user checkout

### Tambah Produk
1. Ketik `/admin`
2. Klik "📦 Kelola Produk"
3. Klik "➕ Tambah Produk"
4. Ikuti langkah-langkah:
   - Nama produk
   - Harga (angka)
   - Stok (angka)
   - Deskripsi
   - Data delivery (voucher, akun, dll)

### Approve/Reject Order
1. Ketik `/admin`
2. Klik "📋 Lihat Pesanan"
3. Review order dengan bukti transfer
4. Klik ✅ Terima atau ❌ Tolak
5. Jika tolak, masukkan alasan

## 💬 Tanya Admin (Q&A)

### User
1. Ketik `/ask` atau klik "📞 Tanya Admin" di menu
2. Ketik pertanyaan
3. Tunggu jawaban admin

### Admin
1. Terima notifikasi pertanyaan
2. Ketik: `/reply [user_id] [jawaban]`
3. Jawaban langsung dikirim ke user

## 🗄️ Database

Bot menggunakan SQLite3 dengan tabel:
- `users` - Data user
- `products` - Daftar produk
- `orders` - Pesanan
- `settings` - Pengaturan (QRIS, dll)
- `ask_history` - Riwayat pertanyaan
- `admin_logs` - Log aktivitas admin

## 📁 File Structure

```
sc-auto-order-bot-mzr/
├── index.js              # Main bot
├── db.js                 # Database
├── handlers/
│   ├── user.js          # User handlers
│   ├── admin.js         # Admin handlers
│   ├── order.js         # Order handlers
│   └── ask.js           # Q&A handlers
├── utils/
│   └── helpers.js       # Helper functions
├── data/
│   └── bot.db           # Database (auto-created)
├── sessions.json        # Session data (auto-created)
├── package.json
├── .env                 # Configuration
└── README.md
```

## ⚠️ Troubleshooting

### Bot tidak konek
```bash
# Cek .env file
# Verifikasi BOT_TOKEN
# Cek internet connection
```

### Error "Cannot find module"
```bash
rm -rf node_modules package-lock.json
npm install
```

### Database error
```bash
rm -f data/bot.db
npm start
```

### Session tidak ter-save
- Pastikan folder `data/` writable
- Cek permission file system

## 📞 Support

Jika ada error, cek console log atau buat issue di repository.

## 📄 License

MIT
