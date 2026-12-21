self.addEventListener('push', function (event) {
    console.log('[Service Worker] Arka planda push sinyali alındı.');

    let notificationTitle = 'Mailmaster Pro';
    let notificationOptions = {
        body: 'Yeni bir mesajın var!',
        icon: self.location.origin + '/logo.png',
        badge: self.location.origin + '/logo.png',
        requireInteraction: true,
        vibrate: [200, 100, 200],
        data: { targetUrl: self.location.origin }
    };

    const dbUrl = 'https://mailmaster-62785-default-rtdb.firebaseio.com/rooms/genel.json?orderBy=%22$key%22&limitToLast=1';

    const pipeline = fetch(dbUrl)
        .then(response => {
            if (!response.ok) throw new Error('Veritabanı yanıt vermedi');
            return response.json();
        })
        .then(data => {
            if (data) {
                const keys = Object.keys(data);
                if (keys.length > 0) {
                    const lastMessage = data[keys[0]];
                    if (lastMessage.sender) notificationTitle = lastMessage.sender;
                    if (lastMessage.text) notificationOptions.body = lastMessage.text;
                    if (lastMessage.roomId) {
                        notificationOptions.data.targetUrl = `${self.location.origin}/?room=${lastMessage.roomId}`;
                        if (lastMessage.roomName) notificationTitle += ` (#${lastMessage.roomName})`;
                    }
                }
            }
            return self.registration.showNotification(notificationTitle, notificationOptions);
        })
        .catch(err => {
            console.error('[Service Worker] Hata:', err);
            return self.registration.showNotification(notificationTitle, notificationOptions);
        });

    event.waitUntil(pipeline);
});

self.addEventListener('notificationclick', function (event) {
    event.notification.close();
    const targetUrl = event.notification.data?.targetUrl || self.location.origin;

    const clickProcess = clients.matchAll({ type: 'window', includeUncontrolled: true })
        .then(windowClients => {
            for (let i = 0; i < windowClients.length; i++) {
                const client = windowClients[i];
                if (client.url.startsWith(self.location.origin) && 'focus' in client) {
                    return client.focus();
                }
            }
            if (clients.openWindow) {
                return clients.openWindow(targetUrl);
            }
        });

    event.waitUntil(clickProcess);
});
