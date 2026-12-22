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
                const data = payload.data || {};
                const info = payload.notification || data || payload;

                const sender = data.senderName || data.sender || '';
                const room = data.roomName || data.groupName || '';
                const isGroup = data.isGroup === 'true' || data.isGroup === true || Boolean(room);

                if (isGroup && room && sender) {
                    // Örn: "Minecraft Lovers" -> "Minecraft Player yeni bir mesaj attı"
                    notificationTitle = room;
                    notificationOptions.body = `${sender} yeni bir mesaj attı`;
                } else if (sender) {
                    // Örn: "Yeni bir mesaj var" -> "Endy'den yeni bir mesaj var"
                    notificationTitle = 'Yeni bir mesaj var';
                    notificationOptions.body = `${sender}'den yeni bir mesaj var`;
                } else {
                    if (info.title) notificationTitle = info.title;
                    if (info.body) notificationOptions.body = info.body;
                }

                if (data.roomId) {
                    notificationOptions.data.targetUrl = `${baseUrl}?room=${encodeURIComponent(data.roomId)}`;
                }
            }
        } catch (err) {
            console.error('[Service Worker] Payload okuma hatası:', err);
        }

        return self.registration.showNotification(notificationTitle, notificationOptions);
    };

    event.waitUntil(show());
});
