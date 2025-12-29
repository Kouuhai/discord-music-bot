# Discord Music Bot

Bot Discord untuk memutar musik dari YouTube dengan command sederhana!

## Fitur

- Putar musik dari YouTube dengan command `!p`
- Queue system untuk antrian musik
- Skip, pause, resume musik
- Tampilkan daftar queue
- Info musik yang sedang diputar

## Command List

| Command | Deskripsi |
|---------|-----------|
| `!p <nama musik>` | Putar musik dari YouTube |
| `!play <nama musik>` | Sama dengan !p |
| `!skip` | Lewati musik yang sedang diputar |
| `!stop` | Hentikan musik dan keluar dari voice channel |
| `!pause` | Jeda musik |
| `!resume` | Lanjutkan musik yang dijeda |
| `!queue` atau `!q` | Lihat daftar queue musik |
| `!np` atau `!nowplaying` | Info musik yang sedang diputar |
| `!help` | Tampilkan daftar command |

## Setup Discord Bot

### 1. Buat Discord Bot

1. Buka [Discord Developer Portal](https://discord.com/developers/applications)
2. Klik **New Application**
3. Beri nama aplikasi Anda dan klik **Create**
4. Pergi ke tab **Bot** di sidebar kiri
5. Klik **Add Bot** dan konfirmasi
6. Di bawah **TOKEN**, klik **Reset Token** dan copy token tersebut (simpan dengan aman!)
7. Aktifkan **MESSAGE CONTENT INTENT** di bagian **Privileged Gateway Intents**

### 2. Dapatkan Client ID

1. Pergi ke tab **OAuth2** > **General**
2. Copy **CLIENT ID** Anda

### 3. Invite Bot ke Server

1. Pergi ke tab **OAuth2** > **URL Generator**
2. Pilih scope: **bot**
3. Pilih Bot Permissions:
   - Send Messages
   - Connect
   - Speak
   - Use Voice Activity
4. Copy generated URL dan buka di browser untuk invite bot ke server Anda

## Instalasi

### 1. Install Dependencies

```bash
npm install
```

### 2. Konfigurasi Environment Variables

1. Copy file `.env.example` menjadi `.env`:
```bash
cp .env.example .env
```

2. Edit file `.env` dan masukkan token bot Anda:
```
DISCORD_TOKEN=paste_token_bot_anda_disini
CLIENT_ID=paste_client_id_anda_disini
```

### 3. Jalankan Bot

```bash
npm start
```

Atau untuk development:

```bash
npm run dev
```

## Cara Menggunakan

1. Join voice channel di server Discord Anda
2. Ketik command di text channel:
   ```
   !p shape of you
   ```
3. Bot akan join voice channel dan mulai memutar musik!

## Contoh Penggunaan

```
!p imagine dragons believer
!p sza kill bill
!play dj remix
!queue
!skip
!pause
!resume
!stop
```

## Troubleshooting

### Bot tidak merespon command

- Pastikan **MESSAGE CONTENT INTENT** sudah diaktifkan di Discord Developer Portal
- Pastikan bot memiliki permission untuk membaca dan mengirim pesan

### Bot tidak bisa join voice channel

- Pastikan bot memiliki permission **Connect** dan **Speak**
- Pastikan Anda sudah join voice channel sebelum menggunakan command

### Error saat install dependencies

Jika ada error terkait ffmpeg atau opus, install dependencies system:

**Windows:**
- ffmpeg akan otomatis terinstall via ffmpeg-static

**Linux/Mac:**
```bash
# Ubuntu/Debian
sudo apt-get install ffmpeg

# Mac
brew install ffmpeg
```

## Requirements

- Node.js v16.9.0 atau lebih tinggi
- Discord Bot Token
- Internet connection untuk streaming YouTube

## Tech Stack

- discord.js v14
- @discordjs/voice
- play-dl (untuk YouTube streaming)
- ffmpeg

## License

MIT

## Support

Jika ada pertanyaan atau masalah, silakan buat issue di repository ini.

---

Selamat menggunakan bot musik Discord! 🎵
