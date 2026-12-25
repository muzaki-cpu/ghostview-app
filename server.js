const express = require('express');
const session = require('express-session');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const ACCESS_PASSWORD = process.env.GHOSTVIEW_PASSWORD || 'ghost2026';
const SESSION_SECRET = process.env.SESSION_SECRET || 'ghostview-super-secret-key-change-me';

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.set('trust proxy', 1);

app.use(session({
  name: 'ghostview.sid',
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000
  }
}));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit.' },
  standardHeaders: true,
  legacyHeaders: false
});

function requireAuth(req, res, next) {
  if (req.session && req.session.authenticated) {
    return next();
  }
  return res.status(401).json({ success: false, message: 'Akses ditolak. Silakan login terlebih dahulu.' });
}

app.get('/api/auth/status', (req, res) => {
  res.json({ authenticated: !!(req.session && req.session.authenticated) });
});

app.post('/api/auth/login', loginLimiter, (req, res) => {
  const { password } = req.body;
  if (!password || typeof password !== 'string') {
    return res.status(400).json({ success: false, message: 'Password wajib diisi.' });
  }
  if (password === ACCESS_PASSWORD) {
    req.session.authenticated = true;
    return res.json({ success: true, message: 'Login berhasil.' });
  }
  return res.status(401).json({ success: false, message: 'Password salah. Hubungi pemilik GhostView.' });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('ghostview.sid');
    res.json({ success: true });
  });
});

app.get('/api/tiktok/profile', requireAuth, async (req, res) => {
  let username = (req.query.username || '').trim().replace(/^@/, '');
  if (!username || !/^[a-zA-Z0-9._]{2,24}$/.test(username)) {
    return res.status(400).json({
      success: false,
      message: 'Username tidak valid. Gunakan huruf, angka, titik, atau garis bawah.'
    });
  }

  const profileUrl = `https://www.tiktok.com/@${username}`;

  try {
    const response = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(profileUrl)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (response.ok) {
      const data = await response.json();
      return res.json({
        success: true,
        profile: {
          username,
          displayName: data.author_name || `@${username}`,
          bio: 'Profil publik TikTok. Detail bio, pengikut, dan mengikuti mengikuti ketersediaan data publik TikTok.',
          avatar: data.thumbnail_url || null,
          followers: 'Lihat di TikTok',
          following: 'Lihat di TikTok',
          url: profileUrl,
          note: 'Data diambil dari sumber publik resmi tanpa melewati pembatasan atau akun privat.'
        }
      });
    }
  } catch (err) {}

  return res.json({
    success: true,
    profile: {
      username,
      displayName: `@${username}`,
      bio: 'Data ringkasan tidak tersedia otomatis saat ini. Kamu tetap dapat membuka profil publik langsung melalui tombol Open Profile.',
      avatar: null,
      followers: 'Tidak tersedia',
      following: 'Tidak tersedia',
      url: profileUrl,
      note: 'Hanya menampilkan akses publik yang sah. Akun privat tidak dapat diakses.'
    }
  });
});

app.get('/api/tiktok/video', requireAuth, async (req, res) => {
  const videoUrl = (req.query.url || '').trim();
  if (!videoUrl.startsWith('https://www.tiktok.com/') && !videoUrl.startsWith('https://vm.tiktok.com/')) {
    return res.status(400).json({
      success: false,
      message: 'Masukkan tautan video publik TikTok yang valid.'
    });
  }

  try {
    const response = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(videoUrl)}`);
    if (!response.ok) {
      return res.status(404).json({ success: false, message: 'Video tidak ditemukan atau bersifat privat.' });
    }
    const data = await response.json();
    return res.json({
      success: true,
      video: {
        title: data.title || 'Video TikTok Publik',
        author: data.author_name || '',
        thumbnail: data.thumbnail_url || null,
        url: videoUrl
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat data video publik saat ini.' });
  }
});

app.use(express.static(path.join(__dirname, 'public')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`GHOSTVIEW berjalan di port ${PORT}`);
});
