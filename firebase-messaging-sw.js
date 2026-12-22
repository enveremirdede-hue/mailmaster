self.addEventListener('push', function (event) {
    const baseUrl = self.location.hostname.includes('github.io')
        ? self.location.origin + '/mailmaster/'
        : self.location.origin + '/';

    let notificationTitle = 'Mailmaster Pro';
    let notificationOptions = {
        body: 'Yeni bir mesajın var!',
        icon: baseUrl + 'logo.png',
        badge: baseUrl + 'logo.png',
        requireInteraction: true,
        vibrate: [200, 100, 200],
        data: { targetUrl: baseUrl }
    };

    const show = async () => {
        try {
            if (event.data) {
                const payload = event.data.json();
                const info = payload.notification || payload.data || payload;
                
                if (info.title) notificationTitle = info.title;
                if (info.body) notificationOptions.body = info.body;
                if (payload.data?.roomId) {
                    notificationOptions.data.targetUrl = `${baseUrl}?room=${encodeURIComponent(payload.data.roomId)}`;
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
    const baseUrl = self.location.hostname.includes('github.io')
        ? self.location.origin + '/mailmaster/'
        : self.location.origin + '/';
    const targetUrl = event.notification.data?.targetUrl || baseUrl;

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
            for (const client of windowClients) {
                if (client.url.startsWith(baseUrl) && 'focus' in client) {
                    if ('navigate' in client) client.navigate(targetUrl);
                    return client.focus();
                }
            }
            if (clients.openWindow) return clients.openWindow(targetUrl);
        })
    );
});
