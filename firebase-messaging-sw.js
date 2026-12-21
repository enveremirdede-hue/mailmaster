self.addEventListener('push', function (event) {
    let notificationTitle = 'Mailmaster Pro';
    let notificationOptions = {
        body: 'Yeni bir mesajın var!',
        icon: self.location.origin + '/logo.png',
        badge: self.location.origin + '/logo.png',
        requireInteraction: true,
        vibrate: [200, 100, 200],
        data: { targetUrl: self.location.origin }
    };

    const show = async () => {
        try {
            // 1. Doğrudan API'den gelen gerçek veriyi (gönderen, oda, mesaj) oku
            if (event.data) {
                const payload = event.data.json();
                const info = payload.notification || payload.data || payload;
                
                if (info.title) notificationTitle = info.title;
                if (info.body) notificationOptions.body = info.body;
                if (payload.data?.roomId) {
                    notificationOptions.data.targetUrl = `${self.location.origin}/?room=${payload.data.roomId}`;
                }
            }
        } catch (err) {
            console.error('[Service Worker] Payload okuma hatası:', err);
        }

        return self.registration.showNotification(notificationTitle, notificationOptions);
    };

    event.waitUntil(show());
});

self.addEventListener('notificationclick', function (event) {
    event.notification.close();
    const targetUrl = event.notification.data?.targetUrl || self.location.origin;

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
            for (const client of windowClients) {
                if (client.url.startsWith(self.location.origin) && 'focus' in client) {
                    return client.focus();
                }
            }
            if (clients.openWindow) return clients.openWindow(targetUrl);
        })
    );
});
