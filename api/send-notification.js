import admin from 'firebase-admin';

// Firebase Admin SDK'yı sadece bir kez başlat (Vercel serverless optimizasyonu)
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      // Vercel Environment Variables'daki \n karakterlerini gerçek satır sonuna çevirir
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
    databaseURL: 'https://mailmaster-62785-default-rtdb.firebaseio.com',
  });
}

export default async function handler(req, res) {
  // CORS izinleri (hem Vercel hem GitHub Pages'ten istek atabilmek için)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Sadece POST isteği kabul edilir.' });
  }

  const { sender, text, roomId, roomName } = req.body || {};

  try {
    // 1. Firebase Realtime Database'den tüm kullanıcıların fcmToken'larını çek
    const usersSnap = await admin.database().ref('users').once('value');
    const users = usersSnap.val() || {};

    const tokens = [];
    for (const [username, userData] of Object.entries(users)) {
      // Mesajı gönderen kişinin kendisine bildirim gitmesin
      if (username !== sender && userData?.fcmToken) {
        tokens.push(userData.fcmToken);
      }
    }

    if (tokens.length === 0) {
      return res.status(200).json({ message: 'Bildirim gönderilecek aktif token bulunamadı.' });
    }

    // 2. Bildirim içeriğini hazırla
    const messagePayload = {
      tokens,
      notification: {
        title: roomName ? `${sender} (#${roomName})` : (sender || 'Mailmaster Pro'),
        body: text || 'Yeni bir mesajın var!',
      },
      data: {
        title: sender || 'Mailmaster Pro',
        body: text || 'Yeni bir mesajın var!',
        roomId: roomId || 'genel',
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
    return res.status(500).json({ error: err.message });
  }
}
