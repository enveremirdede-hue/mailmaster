import admin from 'firebase-admin';

// Firebase Admin SDK'yı sadece bir kez başlat (Vercel serverless optimizasyonu)
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
    databaseURL: 'https://mailmaster-62785-default-rtdb.firebaseio.com',
  });
}

// Sadece kendi sitelerinden gelen isteklere izin ver
const ALLOWED_ORIGINS = [
  'https://mailmaster.vercel.app',
  'https://enveremirdede-hue.github.io', // Kendi GitHub Pages adresinle değiştir
];

export default async function handler(req, res) {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Sadece POST isteği kabul edilir.' });
  }

  const { sender, roomId, roomName } = req.body || {};

  if (!sender) {
    return res.status(400).json({ error: 'Gönderen (sender) bilgisi eksik.' });
  }

  try {
    // 1. Firebase Realtime Database'den tüm kullanıcıların fcmToken'larını çek
    const usersSnap = await admin.database().ref('users').once('value');
    const users = usersSnap.val() || {};

    const tokens = [];
    for (const [username, userData] of Object.entries(users)) {
      if (username !== sender && userData?.fcmToken) {
        tokens.push(userData.fcmToken);
      }
    }

    if (tokens.length === 0) {
      return res.status(200).json({ message: 'Bildirim gönderilecek aktif token bulunamadı.' });
    }

    // 2. İstediğin bildirim başlık ve metnini oluştur
    const isGroup = Boolean(roomName);
    const notifTitle = isGroup ? roomName : 'Yeni bir mesaj var';
    const notifBody = isGroup
      ? `${sender} yeni bir mesaj attı`
      : `${sender}'den yeni bir mesaj var`;

    const messagePayload = {
      tokens,
      notification: {
        title: notifTitle,
        body: notifBody,
      },
      data: {
        senderName: String(sender),
        roomName: isGroup ? String(roomName) : '',
        isGroup: isGroup ? 'true' : 'false',
        roomId: String(roomId || 'genel'),
      },
      webpush: {
        headers: {
          Urgency: 'high',
        },
        notification: {
          requireInteraction: true,
          vibrate: [200, 100, 200],
          icon: 'https://mailmaster.vercel.app/logo.png',
        },
      },
    };

    // 3. Toplu bildirim gönder
    const response = await admin.messaging().sendEachForMulticast(messagePayload);

    return res.status(200).json({
      success: true,
      sentCount: response.successCount,
      failureCount: response.failureCount,
    });
  } catch (err) {
    console.error('FCM Gönderim Hatası:', err);
    return res.status(500).json({ error: 'Bildirim gönderilirken bir hata oluştu.' });
  }
}
