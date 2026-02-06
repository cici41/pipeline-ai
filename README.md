# 🤖 AI Agent Platform - Enterprise Solution

Platform AI lengkap dengan fitur-fitur enterprise untuk mengelola dan mengkonfigurasi AI Agent yang kompleks.

## 📋 Daftar Isi

1. [Fitur Utama](#fitur-utama)
2. [Struktur File](#struktur-file)
3. [Cara Instalasi](#cara-instalasi)
4. [Panduan Penggunaan](#panduan-penggunaan)
5. [Konfigurasi Fitur](#konfigurasi-fitur)
6. [Teknologi yang Digunakan](#teknologi-yang-digunakan)
7. [Customization](#customization)

## ✨ Fitur Utama

### 1. Enterprise AI Features
- **Agent Thinking Mode**: Transparansi proses berpikir AI
- **Identity & Style**: Kustomisasi personality dan tone
- **Smart Router**: Routing otomatis ke department yang tepat
- **Job Specification**: Definisi role dan tanggung jawab AI
- **First Message Setting**: Pesan pembuka otomatis

### 2. Knowledge & RAG Management
- **Knowledge Base Upload**: Upload dokumen PDF, DOCX, TXT
- **Verified Grounding**: Jawaban berdasarkan data faktual
- **Source Citation**: Referensi sumber yang transparan

### 3. Governance & Compliance (GRC)
- **Global Guardrails**: Filter konten SARA, kekerasan, dll
- **Risk & Confidence Scoring**: Penilaian risiko jawaban
- **Human-in-the-Loop**: Approval system untuk konten berisiko
- **Explainability Trace**: Jejak transparansi setiap keputusan

### 4. Actions & Operational Tools
- **Auto Labeling**: Kategorisasi pesan otomatis
- **CSAT & Satisfaction Metrics**: Survei kepuasan pelanggan
- **Auto Follow-up**: Pengiriman pesan terjadwal

### 5. Omnichannel & Integration
- **Web Dashboard**: Interface admin lengkap
- **Social Media Integration**: WhatsApp, Telegram, Instagram, Twitter
- **Audit Trail**: Log lengkap untuk forensik

### 6. Dashboard View (Admin)
- **Management Console**: Upload file dan setting
- **Monitoring Room**: Analytics real-time
- **Approval Queue**: Antrian verifikasi manual

## 📁 Struktur File

```
ai-platform/
├── index.html          # File HTML utama
├── styles.css          # Styling dengan desain futuristik
├── script.js           # JavaScript untuk interaktivitas
└── README.md           # Dokumentasi (file ini)
```

## 🚀 Cara Instalasi

### Metode 1: Langsung Buka di Browser

1. Download semua file (index.html, styles.css, script.js)
2. Letakkan dalam satu folder
3. Double-click file `index.html`
4. Platform akan terbuka di browser default Anda

### Metode 2: Menggunakan Local Server

```bash
# Jika menggunakan Python 3
python -m http.server 8000

# Jika menggunakan Node.js dengan http-server
npx http-server -p 8000

# Kemudian buka browser dan akses
http://localhost:8000
```

### Metode 3: Deploy ke Web Server

1. Upload semua file ke hosting (cPanel, Netlify, Vercel, dll)
2. Akses melalui domain Anda
3. Platform siap digunakan secara online

## 📖 Panduan Penggunaan

### 1. Navigasi Sidebar

- Klik item di sidebar untuk berpindah antar menu
- Menu yang aktif akan ditandai dengan highlight biru
- Badge menunjukkan notifikasi atau fitur baru

### 2. Mengatur Fitur

1. **Buka Feature Card**: Klik pada card fitur yang ingin dikonfigurasi
2. **Modal Configuration**: Modal akan muncul dengan form konfigurasi
3. **Isi Form**: Sesuaikan pengaturan sesuai kebutuhan
4. **Save**: Klik tombol "Save Changes" untuk menyimpan

### 3. Collection Management

- Klik header collection untuk expand/collapse
- Tombol toggle (▼) di kanan atas untuk membuka/tutup collection
- **Tombol Close (×)**: Klik untuk hide collection yang tidak diperlukan
- **Restore Button**: Muncul otomatis ketika ada collection yang di-hide
- **Undo**: Notification muncul dengan opsi undo dalam 5 detik
- Semua fitur dalam satu collection dapat dikelola bersama

### 4. Chat Assistant

- Assistant berada di pojok kanan bawah
- **Tombol Close (×)**: Tutup chat assistant ketika tidak diperlukan
- **Toggle Button**: Tombol floating muncul untuk membuka kembali chat
- Ketik pesan dan tekan Enter atau klik Send
- AI akan merespons dengan saran dan bantuan

## ⚙️ Konfigurasi Fitur

### Agent Thinking Mode

```javascript
// Konfigurasi thinking mode
{
  mode: 'medium',        // low, medium, high
  confidence: true,      // Show confidence score
  reasoning: true        // Log reasoning steps
}
```

### Identity & Style

```javascript
// Konfigurasi identitas AI
{
  name: 'AI Assistant',
  personality: 'friendly',  // formal, friendly, casual, technical
  tone: 'professional',     // empathetic, professional, enthusiastic, concise
  language: 'id'            // id, en, multi
}
```

### Smart Router

```javascript
// Konfigurasi routing
{
  enabled: true,
  rules: [
    { keywords: ['HR', 'recruitment'], route: 'HR Department' },
    { keywords: ['bug', 'error'], route: 'IT Support' }
  ],
  fallback: 'General Support'
}
```

### Knowledge Base

```javascript
// Konfigurasi knowledge base
{
  indexMethod: 'semantic',  // semantic, keyword, hybrid
  chunkSize: 500,          // tokens per chunk
  files: []                // uploaded files
}
```

### Global Guardrails

```javascript
// Konfigurasi guardrails
{
  enabled: true,
  sensitivity: 'medium',   // low, medium, high
  action: 'block',         // block, warn, log
  categories: [
    'hate_speech',
    'violence',
    'adult_content',
    'personal_data',
    'confidential'
  ]
}
```

## 🎨 Teknologi yang Digunakan

### Frontend
- **HTML5**: Struktur semantik modern
- **CSS3**: 
  - CSS Variables untuk theming
  - Flexbox & Grid untuk layout
  - Animations & Transitions
  - Backdrop filters untuk glassmorphism
- **JavaScript ES6+**:
  - Modular architecture
  - Event-driven programming
  - Dynamic DOM manipulation

### Design System
- **Typography**: 
  - Display: Orbitron (futuristik)
  - Body: Rajdhani (modern & readable)
- **Color Palette**:
  - Primary: #4169ff (Electric Blue)
  - Accent: #00f0ff (Cyan), #b24bf3 (Purple)
  - Success: #00ff88 (Green)
  - Warning: #ff9500 (Orange)
  - Danger: #ff3b5c (Red)

### Features
- Responsive Design (Desktop & Mobile)
- Dark Mode dengan gradient futuristik
- Smooth animations & transitions
- Interactive modals & tooltips
- Real-time chat interface
- Dynamic form generation

## 🎯 Customization

### Fitur Close/Hide Dashboard

Platform ini dilengkapi dengan kemampuan untuk menyembunyikan dashboard:

**1. Close Chat Assistant:**
- Klik tombol (×) di header chat
- Chat akan slide down dan tersembunyi
- Tombol floating (💬) muncul untuk membuka kembali

**2. Close Feature Collections:**
- Setiap collection memiliki tombol close (×) di header
- Collection akan slide out dan tersembunyi
- Notification muncul dengan opsi "Undo" (5 detik)
- Tombol "Restore Hidden" muncul di action bar

**3. Restore Hidden Collections:**
- Klik "Restore Hidden" untuk menampilkan semua collection
- Collections akan muncul dengan animasi slide in
- Counter menunjukkan berapa collection yang di-restore

### Mengubah Warna Tema

Edit variabel di `styles.css`:

```css
:root {
    --primary-blue: #4169ff;      /* Warna utama */
    --electric-cyan: #00f0ff;     /* Warna accent */
    --neon-purple: #b24bf3;       /* Warna sekunder */
}
```

### Menambah Fitur Baru

1. Edit `script.js`, tambahkan konfigurasi di `featureConfigs`:

```javascript
featureConfigs['new-feature'] = {
    title: '🎯 Nama Fitur',
    content: `
        <div class="config-section">
            <h3>Konfigurasi Fitur</h3>
            <!-- Form HTML -->
        </div>
    `,
    save: function() {
        // Logic untuk save
    }
};
```

2. Tambahkan feature card di `index.html`:

```html
<div class="feature-card" onclick="openFeature('new-feature')">
    <div class="feature-icon">🎯</div>
    <div class="feature-content">
        <h3 class="feature-title">Nama Fitur</h3>
        <p class="feature-desc">Deskripsi fitur</p>
    </div>
    <button class="feature-status active">Active</button>
</div>
```

### Mengubah Font

1. Pilih font dari [Google Fonts](https://fonts.google.com)
2. Update `<link>` di `index.html`
3. Update CSS variables di `styles.css`:

```css
:root {
    --font-display: 'YourDisplayFont', sans-serif;
    --font-body: 'YourBodyFont', sans-serif;
}
```

## 🔧 Troubleshooting

### Modal Tidak Muncul
- Pastikan JavaScript loaded dengan benar
- Check console browser untuk error
- Verify `featureConfigs` terdefinisi

### Styling Tidak Muncul
- Clear browser cache
- Pastikan `styles.css` di path yang benar
- Check network tab di browser DevTools

### Chat Tidak Berfungsi
- Verify event listener untuk Enter key
- Check function `sendMessage()` di console
- Pastikan DOM element dengan id "chatInput" ada

## 📱 Responsive Design

Platform ini fully responsive dan bekerja di:
- Desktop (1920px+)
- Laptop (1200px - 1920px)
- Tablet (768px - 1200px)
- Mobile (< 768px)

## 🔐 Keamanan

- Input sanitization untuk mencegah XSS
- Content Security Policy ready
- No external dependencies yang berbahaya
- Local storage untuk data sensitif

## 📄 Lisensi

Platform ini dibuat untuk tujuan demonstrasi dan pembelajaran. Silakan modifikasi sesuai kebutuhan Anda.

## 🤝 Kontribusi

Untuk menambah atau memperbaiki fitur:
1. Fork repository ini
2. Buat branch baru untuk fitur
3. Commit changes Anda
4. Submit pull request

## 📞 Support

Jika ada pertanyaan atau masalah:
- Buka issue di GitHub
- Email: support@aiplatform.com (placeholder)
- Documentation: Baca README ini dengan teliti

---

**Dibuat dengan ❤️ untuk Enterprise AI Solutions**

Version: 1.0.0 | Last Updated: February 2026
