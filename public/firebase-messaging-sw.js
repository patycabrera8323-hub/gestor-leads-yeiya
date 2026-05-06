// ─────────────────────────────────────────────────────────────────────────────
// firebase-messaging-sw.js  — Service Worker para notificaciones push (FCM)
// IMPORTANTE: Este archivo debe estar en /public para que Vite lo copie a dist/
// ─────────────────────────────────────────────────────────────────────────────

importScripts("https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyCAALhyzdXrwvmj-W_6NWNemjxrXerpL8M",
  authDomain: "bot-yeiya.firebaseapp.com",
  projectId: "bot-yeiya",
  storageBucket: "bot-yeiya.firebasestorage.app",
  messagingSenderId: "96981785436",
  appId: "1:96981785436:web:162872706cd8ee76ccbf99",
});

const messaging = firebase.messaging();

// ── Notificación cuando la app está en SEGUNDO PLANO / CERRADA ─────────────
messaging.onBackgroundMessage((payload) => {
  console.log("[FCM SW] Mensaje en background:", payload);

  const title = payload.notification?.title || "🔔 Nuevo Lead";
  const options = {
    body: payload.notification?.body || "Tienes un nuevo contacto en Yeiya.",
    icon: "/icons/icon-512x512.png",
    badge: "/icons/icon-512x512.png",
    vibrate: [200, 100, 200],
    requireInteraction: true,
    data: payload.data || {},
    actions: [
      { action: "open", title: "Ver lead" },
      { action: "dismiss", title: "Descartar" },
    ],
  };

  self.registration.showNotification(title, options);
});

// ── Al hacer clic en la notificación: abrir la app ─────────────────────────
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  if (event.action === "dismiss") return;

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        // Si ya hay una ventana abierta, enfócala
        for (const client of clientList) {
          if (client.url && "focus" in client) {
            return client.focus();
          }
        }
        // Si no hay ventana, abre una nueva
        if (clients.openWindow) {
          return clients.openWindow("/");
        }
      })
  );
});
