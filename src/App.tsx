import React, { useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, query, doc, updateDoc, setDoc } from 'firebase/firestore';
import { db, messaging, getToken, onMessage, VAPID_KEY } from './firebase';
import { Mail, Phone, MessageSquare, Send, CheckCircle2, Circle, Bell, BellOff, Smartphone } from 'lucide-react';

interface Lead {
  id: string;
  // Bot fields
  name?: string;
  phone?: string;
  // Web form fields
  clientName?: string;
  phoneNumber?: string;
  // Shared/display fields (normalized)
  displayName: string;
  displayPhone: string;
  email: string;
  requirement?: string;
  timestamp?: any;
  attended?: boolean;
  comment?: string;
  commentDate?: string;
  serviceInterest?: string;
  contactDate?: string;
}

const SERVICE_OPTIONS = [
  "Página web",
  "Bot",
  "Automatización",
  "Análisis de datos",
  "Cursos",
  "App"
];

// ─── Notification helper ──────────────────────────────────────────────────────
function showLeadNotification(lead: Lead) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;

  const service = lead.serviceInterest ? ` — ${lead.serviceInterest}` : '';
  const n = new Notification(`🔔 Nuevo lead: ${lead.displayName}`, {
    body: `Interesado en${service || ' tus servicios'}.\nToca para ver los detalles.`,
    icon: '/icons/icon-512x512.png',
    badge: '/icons/icon-512x512.png',
    tag: lead.id,
    requireInteraction: true,
  });
  n.onclick = () => {
    window.focus();
    n.close();
  };
}

// ─── LeadRow component ─────────────────────────────────────────────────────────
interface LeadRowProps {
  key?: React.Key;
  lead: Lead;
  index: number;
  onToggleAttended: (id: string, status: boolean) => Promise<void>;
  onUpdateComment: (id: string, comment: string) => Promise<void>;
  onUpdateService: (id: string, service: string) => Promise<void>;
  onUpdateContactDate: (id: string, date: string) => Promise<void>;
}

function LeadRow({
  lead,
  index,
  onToggleAttended,
  onUpdateComment,
  onUpdateService,
  onUpdateContactDate,
}: LeadRowProps) {
  const [comment, setComment] = useState(lead.comment || '');
  const [service, setService] = useState(lead.serviceInterest || '');
  const [contactDate, setContactDate] = useState(lead.contactDate || '');

  useEffect(() => {
    if (lead.comment !== undefined) setComment(lead.comment);
    if (lead.serviceInterest !== undefined) setService(lead.serviceInterest);
    if (lead.contactDate !== undefined) setContactDate(lead.contactDate);
  }, [lead.comment, lead.serviceInterest, lead.contactDate]);

  const handleBlur = () => {
    if (comment !== lead.comment) {
      onUpdateComment(lead.id, comment);
    }
  };

  const attendedBg = index % 2 === 0 ? 'bg-purple-50' : 'bg-emerald-50';

  return (
    <tr className={`border-b border-gray-100 transition-colors ${lead.attended ? attendedBg : 'hover:bg-gray-50 bg-white'}`}>
      <td className="px-4 py-4 whitespace-nowrap text-center">
        <button
          onClick={() => onToggleAttended(lead.id, !!lead.attended)}
          className="inline-flex items-center justify-center p-1 rounded-full hover:bg-gray-200 transition-colors"
          title={lead.attended ? 'Marcar como pendiente' : 'Marcar como atendido'}
        >
          {lead.attended ? (
            <CheckCircle2 className="w-6 h-6 text-emerald-500" />
          ) : (
            <Circle className="w-6 h-6 text-gray-300" />
          )}
        </button>
      </td>
      <td className="px-4 py-4">
        <div className="font-semibold text-gray-900">{lead.displayName}</div>
        {lead.timestamp && (
          <div className="text-xs text-gray-400 mt-1">
            {(() => {
              const ts = lead.timestamp;
              const d = ts?.seconds
                ? new Date(ts.seconds * 1000)       // Firestore Timestamp
                : typeof ts === 'string'
                ? new Date(ts)                       // ISO string
                : null;
              return d && !isNaN(d.getTime())
                ? d.toLocaleString('es-MX')
                : 'Sin fecha';
            })()}
          </div>
        )}
      </td>
      <td className="px-4 py-4 whitespace-nowrap">
        <div className="flex flex-col space-y-1.5 text-sm text-gray-600">
          <div className="flex items-center gap-2">
            <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span className="truncate max-w-[150px]" title={lead.email}>{lead.email || '—'}</span>
          </div>
          <div className="flex items-center gap-2">
            <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span>{lead.displayPhone}</span>
          </div>
        </div>
      </td>
      <td className="px-4 py-4">
        <p className="text-sm text-gray-700 line-clamp-3 min-w-[200px]" title={lead.requirement}>
          {lead.requirement || 'No especificado'}
        </p>
      </td>
      <td className="px-4 py-4 min-w-[180px]">
        <select
          className="w-full text-sm border border-gray-200 rounded-lg p-2 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 bg-white"
          value={service}
          onChange={(e) => {
            setService(e.target.value);
            onUpdateService(lead.id, e.target.value);
          }}
        >
          <option value="" disabled>Seleccionar...</option>
          {SERVICE_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      </td>
      <td className="px-4 py-4 min-w-[150px]">
        <input
          type="date"
          className="w-full text-sm border border-gray-200 rounded-lg p-2 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
          value={contactDate}
          onChange={(e) => {
            setContactDate(e.target.value);
            onUpdateContactDate(lead.id, e.target.value);
          }}
        />
      </td>
      <td className="px-4 py-4">
        <textarea
          className="w-full text-sm border border-gray-200 rounded-lg p-2.5 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 resize-none min-w-[200px]"
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          onBlur={handleBlur}
          placeholder="Añadir comentario (Click fuera para guardar)..."
        />
        {lead.commentDate && (
          <div className="text-[10px] text-gray-400 mt-1 text-right">
            Actualizado: {new Date(lead.commentDate).toLocaleString('es-MX')}
          </div>
        )}
      </td>
      <td className="px-4 py-4 whitespace-nowrap text-right">
        <div className="flex gap-1.5 justify-end">
          {lead.displayPhone && lead.displayPhone !== '—' && (
            <a
              href={`https://wa.me/${lead.displayPhone.replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 text-white bg-[#25D366] hover:bg-[#128C7E] rounded-full transition-colors shadow-sm"
              title="Enviar WhatsApp"
            >
              <Send className="w-3.5 h-3.5" />
            </a>
          )}
          {lead.displayPhone && lead.displayPhone !== '—' && (
            <a
              href={`tel:${lead.displayPhone}`}
              className="p-2 text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 rounded-full transition-colors shadow-sm"
              title="Llamar"
            >
              <Phone className="w-3.5 h-3.5" />
            </a>
          )}
          {lead.email && lead.email !== '—' && (
            <a
              href={`mailto:${lead.email}`}
              className="p-2 text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 rounded-full transition-colors shadow-sm"
              title="Enviar Correo"
            >
              <Mail className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </td>
    </tr>
  );
}

// ─── Toast notification component ─────────────────────────────────────────────
function Toast({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 6000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-start gap-3 bg-slate-900 text-white rounded-2xl shadow-2xl px-5 py-4 max-w-sm border border-cyan-500/30 animate-slide-in">
      <div className="mt-0.5 w-9 h-9 rounded-full bg-cyan-500/20 flex items-center justify-center shrink-0">
        <Bell className="w-5 h-5 text-cyan-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm text-cyan-300">¡Nuevo Lead!</p>
        <p className="text-sm text-white/90 truncate">{lead.displayName}</p>
        {lead.serviceInterest && (
          <p className="text-xs text-white/50 mt-0.5">{lead.serviceInterest}</p>
        )}
      </div>
      <button onClick={onClose} className="text-white/40 hover:text-white text-lg leading-none mt-0.5">×</button>
    </div>
  );
}

// ─── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>('default');
  const [toast, setToast] = useState<Lead | null>(null);
  const [fcmStatus, setFcmStatus] = useState<'idle' | 'loading' | 'subscribed' | 'error'>('idle');

  // Track known lead IDs to detect NEW ones
  const knownLeadIds = useRef<Set<string>>(new Set());
  const isFirstLoad = useRef(true);

  // ── Request notification permission on mount
  useEffect(() => {
    if ('Notification' in window) {
      setNotifPermission(Notification.permission);
      // Si ya tenía permiso, verificar si ya está suscrito
      if (Notification.permission === 'granted') {
        setFcmStatus('subscribed');
      }
    }
  }, []);

  // ── Escuchar mensajes FCM cuando la app está en PRIMER PLANO
  useEffect(() => {
    const unsubscribe = onMessage(messaging, (payload) => {
      console.log('[FCM] Mensaje en primer plano:', payload);
      // El toast in-app ya maneja esto via Firestore, pero podemos mostrar uno extra
    });
    return () => unsubscribe();
  }, []);

  const requestNotifPermission = async () => {
    if (!('Notification' in window)) {
      alert('Tu navegador no soporta notificaciones.');
      return;
    }
    const result = await Notification.requestPermission();
    setNotifPermission(result);
  };

  // ── Activar Push Notifications al celular con FCM ─────────────────────────
  const activatePushNotifications = async () => {
    if (!VAPID_KEY || VAPID_KEY.length < 20) {
      setError('⚠️ Debes configurar tu VAPID Key en src/firebase.ts antes de activar push.');
      setTimeout(() => setError(null), 5000);
      return;
    }

    setFcmStatus('loading');
    try {
      const permission = await Notification.requestPermission();
      setNotifPermission(permission);

      if (permission !== 'granted') {
        setFcmStatus('error');
        setError('Permiso denegado. Activa las notificaciones en tu navegador.');
        setTimeout(() => setError(null), 4000);
        return;
      }

      // Obtener token FCM del dispositivo
      const token = await getToken(messaging, { vapidKey: VAPID_KEY });

      if (token) {
        console.log('[FCM] Token del dispositivo:', token);
        // Guardar token en Firestore para poder enviar push desde el bot
        await setDoc(doc(db, 'fcm_tokens', token), {
          token,
          device: navigator.userAgent,
          createdAt: new Date().toISOString(),
          active: true,
        });
        setFcmStatus('subscribed');
      } else {
        setFcmStatus('error');
        setError('No se pudo obtener el token. Asegúrate de tener la VAPID Key correcta.');
        setTimeout(() => setError(null), 5000);
      }
    } catch (err) {
      console.error('[FCM] Error:', err);
      setFcmStatus('error');
      setError('Error al activar notificaciones push. Revisa la consola.');
      setTimeout(() => setError(null), 5000);
    }
  };

  // ── Firestore real-time listener
  useEffect(() => {
    const q = query(collection(db, 'leads'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const leadsData: Lead[] = [];
      snapshot.forEach((d) => {
        const data = d.data();
        // Normalize: support both bot format and web form format
        const displayName = data.clientName || data.name || 'Sin nombre';
        const displayPhone = data.phoneNumber || data.phone || '—';
        leadsData.push({
          id: d.id,
          ...data,
          displayName,
          displayPhone,
          email: data.email || '—',
        } as Lead);
      });

      // Sort: most recent first — handle both Firestore Timestamp and ISO string
      leadsData.sort((a, b) => {
        const toMs = (ts: any): number => {
          if (!ts) return 0;
          if (ts.seconds) return ts.seconds * 1000; // Firestore Timestamp
          if (typeof ts === 'string') return new Date(ts).getTime(); // ISO string
          return 0;
        };
        return toMs(b.timestamp) - toMs(a.timestamp);
      });

      // ── Detect new leads (skip first load to avoid spamming)
      if (!isFirstLoad.current) {
        leadsData.forEach((lead) => {
          if (!knownLeadIds.current.has(lead.id)) {
            // It's a brand new lead!
            showLeadNotification(lead);
            setToast(lead);

            // 🔔 Notificación push vía ntfy.sh (Canal Seguro)
            const service = lead.serviceInterest ? ` | ${lead.serviceInterest}` : '';
            fetch('https://ntfy.sh/yeiya-leads-secure-7x2w9q-patycabrera-2026', {
              method: 'POST',
              headers: {
                'Title': `🔔 Nuevo lead: ${lead.displayName}`,
                'Priority': 'high',
                'Tags': 'bell,tada',
              },
              body: `📱 ${lead.displayPhone}\n📧 ${lead.email}${service}`,
            }).catch(() => {}); // silencioso si falla
          }
        });
      }

      // Update known IDs
      knownLeadIds.current = new Set(leadsData.map((l) => l.id));
      isFirstLoad.current = false;

      setLeads(leadsData);
      setLoading(false);
    }, (err) => {
      console.error('Error fetching leads:', err);
      setError(err.message);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleToggleAttended = async (id: string, currentStatus: boolean) => {
    try {
      await updateDoc(doc(db, 'leads', id), { attended: !currentStatus });
    } catch {
      setError('Error al actualizar el estado del lead.');
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleUpdateComment = async (id: string, comment: string) => {
    try {
      await updateDoc(doc(db, 'leads', id), { comment, commentDate: new Date().toISOString() });
    } catch {
      setError('Error al guardar el comentario.');
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleUpdateService = async (id: string, service: string) => {
    try {
      await updateDoc(doc(db, 'leads', id), { serviceInterest: service });
    } catch {
      setError('Error al actualizar el servicio.');
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleUpdateContactDate = async (id: string, date: string) => {
    try {
      await updateDoc(doc(db, 'leads', id), { contactDate: date });
    } catch {
      setError('Error al actualizar la fecha de contacto.');
      setTimeout(() => setError(null), 3000);
    }
  };

  const pendingCount = leads.filter((l) => !l.attended).length;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">

      {/* ── Header ── */}
      <header className="bg-slate-900 border-b border-slate-700 py-4 px-4 sm:px-8 shrink-0 shadow-lg">
        <div className="max-w-[1400px] mx-auto flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-3">
            <img src="/icons/icon-512x512.png" alt="Yeiya" className="w-9 h-9 rounded-xl" />
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Gestor de Leads</h1>
              <p className="text-slate-400 text-xs mt-0.5">Yeiya · Panel privado</p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Pending badge */}
            {pendingCount > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-full flex items-center gap-2">
                <span className="text-amber-400 font-bold text-sm">{pendingCount}</span>
                <span className="text-amber-300 text-xs">pendiente{pendingCount !== 1 ? 's' : ''}</span>
              </div>
            )}

            {/* Total leads badge */}
            <div className="bg-cyan-500/10 border border-cyan-500/20 px-3 py-1.5 rounded-full">
              <span className="text-cyan-400 font-bold text-sm">{leads.length}</span>
              <span className="text-cyan-300 text-xs ml-1.5">lead{leads.length !== 1 ? 's' : ''}</span>
            </div>

            {/* Notification toggle — navegador */}
            <button
              onClick={requestNotifPermission}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                notifPermission === 'granted'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-slate-700 border-slate-600 text-slate-300 hover:bg-slate-600'
              }`}
              title={notifPermission === 'granted' ? 'Notificaciones del navegador activas' : 'Activar notificaciones del navegador'}
            >
              {notifPermission === 'granted' ? (
                <Bell className="w-3.5 h-3.5" />
              ) : (
                <BellOff className="w-3.5 h-3.5" />
              )}
              {notifPermission === 'granted' ? 'Alertas activas' : 'Alertas'}
            </button>

            {/* Push al celular — FCM */}
            <button
              onClick={activatePushNotifications}
              disabled={fcmStatus === 'loading' || fcmStatus === 'subscribed'}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all disabled:opacity-60 disabled:cursor-not-allowed ${
                fcmStatus === 'subscribed'
                  ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
                  : fcmStatus === 'error'
                  ? 'bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20'
                  : 'bg-slate-700 border-slate-600 text-slate-300 hover:bg-slate-600'
              }`}
              title={fcmStatus === 'subscribed' ? 'Push al celular activado' : 'Activar push notifications al celular'}
            >
              <Smartphone className="w-3.5 h-3.5" />
              {fcmStatus === 'loading' ? 'Activando...' :
               fcmStatus === 'subscribed' ? 'Push activo' :
               fcmStatus === 'error' ? 'Error push' :
               'Push celular'}
            </button>

            {/* Live indicator */}
            <div className="bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-full flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-xs font-medium text-emerald-400">En vivo</span>
            </div>
          </div>
        </div>
      </header>

      {/* ── Error banner ── */}
      {error && (
        <div className="bg-red-50 text-red-600 px-4 py-3 border-b border-red-100 text-center text-sm font-medium">
          {error}
        </div>
      )}

      {/* ── Main content ── */}
      <main className="flex-1 p-4 sm:p-6 max-w-[1400px] mx-auto w-full">
        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-12 flex flex-col items-center justify-center gap-4 text-gray-400">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-cyan-600"></div>
            <p className="text-sm">Cargando leads...</p>
          </div>
        ) : leads.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-16 text-center">
            <div className="inline-flex justify-center items-center w-20 h-20 rounded-full bg-slate-50 text-slate-300 mb-4 border border-gray-100">
              <MessageSquare className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900">Sin leads por ahora</h3>
            <p className="text-gray-400 mt-2 text-sm">Los nuevos contactos aparecerán aquí al instante.</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-gray-200 text-[11px] uppercase tracking-wider text-gray-500 font-semibold">
                  <th className="px-4 py-4 text-center w-24">Atendido</th>
                  <th className="px-4 py-4">Lead</th>
                  <th className="px-4 py-4">Contacto</th>
                  <th className="px-4 py-4 min-w-[200px]">Requerimiento</th>
                  <th className="px-4 py-4 min-w-[180px]">Servicio</th>
                  <th className="px-4 py-4 min-w-[150px]">Fecha contacto</th>
                  <th className="px-4 py-4 min-w-[200px]">Comentarios</th>
                  <th className="px-4 py-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {leads.map((lead: Lead, index: number) => (
                  <LeadRow
                    key={lead.id}
                    lead={lead}
                    index={index}
                    onToggleAttended={handleToggleAttended}
                    onUpdateComment={handleUpdateComment}
                    onUpdateService={handleUpdateService}
                    onUpdateContactDate={handleUpdateContactDate}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* ── In-app toast notification ── */}
      {toast && <Toast lead={toast} onClose={() => setToast(null)} />}

      {/* ── Toast animation style ── */}
      <style>{`
        @keyframes slide-in {
          from { transform: translateY(30px); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
        .animate-slide-in { animation: slide-in 0.35s ease-out forwards; }
      `}</style>
    </div>
  );
}