import React, { useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, query, doc, updateDoc, setDoc } from 'firebase/firestore';
import { db, messaging, getToken, onMessage, VAPID_KEY } from './firebase';
import { Mail, Phone, MessageSquare, Send, CheckCircle2, Circle, Bell, BellOff, Smartphone, Clock, User, Briefcase, Calendar, ChevronRight, LayoutGrid, List } from 'lucide-react';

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

// ─── Helper: Format Date Safely ───────────────────────────────────────────────
function formatSafeDate(ts: any): string {
  if (!ts) return 'Sin fecha';
  try {
    const d = ts?.seconds
      ? new Date(ts.seconds * 1000)       // Firestore Timestamp
      : typeof ts === 'string'
      ? new Date(ts)                       // ISO string
      : null;
    
    if (!d || isNaN(d.getTime())) return 'Fecha pendiente';
    return d.toLocaleString('es-MX', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return 'Error en fecha';
  }
}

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

// ─── Mobile Card Component ──────────────────────────────────────────────────
function LeadCard({ 
  lead, 
  onToggleAttended, 
  onUpdateComment, 
  onUpdateService, 
  onUpdateContactDate 
}: { 
  lead: Lead; 
  onToggleAttended: (id: string, s: boolean) => void;
  onUpdateComment: (id: string, c: string) => void;
  onUpdateService: (id: string, s: string) => void;
  onUpdateContactDate: (id: string, d: string) => void;
}) {
  const [comment, setComment] = useState(lead.comment || '');
  
  return (
    <div className={`bg-white rounded-2xl p-5 mb-4 shadow-sm border transition-all ${lead.attended ? 'border-emerald-100 bg-emerald-50/20' : 'border-gray-100 shadow-md'}`}>
      <div className="flex justify-between items-start mb-4">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold ${lead.attended ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
            {lead.displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <h3 className="font-bold text-gray-900 leading-tight">{lead.displayName}</h3>
            <p className="text-[11px] text-gray-400 flex items-center gap-1 mt-0.5">
              <Clock className="w-3 h-3" /> {formatSafeDate(lead.timestamp)}
            </p>
          </div>
        </div>
        <button 
          onClick={() => onToggleAttended(lead.id, !!lead.attended)}
          className={`p-2 rounded-xl transition-all ${lead.attended ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' : 'bg-gray-100 text-gray-400'}`}
        >
          {lead.attended ? <CheckCircle2 className="w-6 h-6" /> : <Circle className="w-6 h-6" />}
        </button>
      </div>

      <div className="space-y-3 mb-5">
        <div className="flex items-center gap-3 text-sm text-gray-600 bg-white/50 p-2 rounded-lg border border-gray-50">
          <Phone className="w-4 h-4 text-cyan-500" />
          <span className="font-medium">{lead.displayPhone}</span>
        </div>
        <div className="flex items-center gap-3 text-sm text-gray-600 bg-white/50 p-2 rounded-lg border border-gray-50">
          <Mail className="w-4 h-4 text-cyan-500" />
          <span className="truncate">{lead.email}</span>
        </div>
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
          <p className="text-xs text-slate-400 uppercase font-bold mb-1">Requerimiento:</p>
          <p className="text-sm text-slate-700 leading-relaxed italic">"{lead.requirement || 'Sin detalles extra'}"</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-4">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] text-gray-400 uppercase font-bold ml-1">Servicio:</span>
          <select
            className="w-full text-xs border-gray-200 rounded-lg p-2 bg-white"
            value={lead.serviceInterest || ''}
            onChange={(e) => onUpdateService(lead.id, e.target.value)}
          >
            <option value="">Seleccionar...</option>
            {SERVICE_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] text-gray-400 uppercase font-bold ml-1">Cita:</span>
          <input
            type="date"
            className="w-full text-xs border-gray-200 rounded-lg p-2"
            value={lead.contactDate || ''}
            onChange={(e) => onUpdateContactDate(lead.id, e.target.value)}
          />
        </div>
      </div>

      <textarea
        className="w-full text-xs border-gray-200 rounded-xl p-3 mb-4 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-cyan-500 transition-all outline-none"
        placeholder="Añadir comentario interno..."
        rows={2}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        onBlur={() => comment !== lead.comment && onUpdateComment(lead.id, comment)}
      />

      <div className="flex gap-2">
        {lead.displayPhone !== '—' && (
          <a href={`https://wa.me/${lead.displayPhone.replace(/\D/g, '')}`} target="_blank" className="flex-1 bg-[#25D366] text-white py-3 rounded-xl flex items-center justify-center gap-2 font-bold text-sm shadow-lg shadow-green-100">
            <Send className="w-4 h-4" /> WhatsApp
          </a>
        )}
        <a href={`tel:${lead.displayPhone}`} className="bg-white border border-gray-200 p-3 rounded-xl text-gray-700">
          <Phone className="w-5 h-5" />
        </a>
      </div>
    </div>
  );
}

// ─── Toast notification ──────────────────────────────────────────────────────
function Toast({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 6000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div className="fixed bottom-6 inset-x-6 sm:inset-x-auto sm:right-6 z-[100] flex items-start gap-3 bg-slate-900 text-white rounded-2xl shadow-2xl px-5 py-4 max-w-sm border border-cyan-500/30 animate-slide-in">
      <div className="mt-0.5 w-9 h-9 rounded-full bg-cyan-500/20 flex items-center justify-center shrink-0">
        <Bell className="w-5 h-5 text-cyan-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm text-cyan-300">¡Nuevo Lead!</p>
        <p className="text-sm text-white/90 truncate">{lead.displayName}</p>
      </div>
      <button onClick={onClose} className="text-white/40 hover:text-white text-xl leading-none mt-0.5">×</button>
    </div>
  );
}

// ─── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'pending' | 'followup'>('pending');
  const [toast, setToast] = useState<Lead | null>(null);
  const [fcmStatus, setFcmStatus] = useState<'idle' | 'loading' | 'subscribed' | 'error'>('idle');

  const knownLeadIds = useRef<Set<string>>(new Set());
  const isFirstLoad = useRef(true);

  // ── Firestore real-time listener
  useEffect(() => {
    const q = query(collection(db, 'leads'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const leadsData: Lead[] = [];
      snapshot.forEach((d) => {
        const data = d.data();
        const displayName = data.clientName || data.name || 'Sin nombre';
        const displayPhone = data.phoneNumber || data.phone || '—';
        leadsData.push({
          id: d.id,
          ...data,
          displayName,
          displayPhone,
          email: data.email || '—',
          requirement: data.requirement || data.serviceInterest || 'Interesado en servicios'
        } as Lead);
      });

      leadsData.sort((a, b) => {
        const toMs = (ts: any): number => {
          if (!ts) return 0;
          if (ts.seconds) return ts.seconds * 1000;
          if (typeof ts === 'string') return new Date(ts).getTime();
          return 0;
        };
        return toMs(b.timestamp) - toMs(a.timestamp);
      });

      if (!isFirstLoad.current) {
        leadsData.forEach((lead) => {
          if (!knownLeadIds.current.has(lead.id)) {
            showLeadNotification(lead);
            setToast(lead);

            // 🔔 ntfy.sh Secure Channel
            fetch('https://ntfy.sh/yeiya-leads-secure-7x2w9q-patycabrera-2026', {
              method: 'POST',
              headers: {
                'Title': `🔔 Nuevo lead: ${lead.displayName}`,
                'Priority': 'high',
                'Tags': 'bell,tada',
              },
              body: `📱 ${lead.displayPhone}\n📧 ${lead.email}\n💡 ${lead.requirement}`,
            }).catch(() => {});
          }
        });
      }

      knownLeadIds.current = new Set(leadsData.map((l) => l.id));
      isFirstLoad.current = false;
      setLeads(leadsData);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleToggleAttended = async (id: string, currentStatus: boolean) => {
    try {
      await updateDoc(doc(db, 'leads', id), { attended: !currentStatus });
    } catch {
      setError('Error al actualizar.');
      setTimeout(() => setError(null), 3000);
    }
  };

  const filteredLeads = leads.filter(l => activeTab === 'pending' ? !l.attended : l.attended);
  const pendingCount = leads.filter(l => !l.attended).length;

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans">
      
      {/* ── Mobile-Optimized Header ── */}
      <header className="bg-slate-900 pt-6 pb-4 px-5 sticky top-0 z-50 shadow-2xl">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-cyan-500 rounded-2xl flex items-center justify-center shadow-lg shadow-cyan-500/30">
              <Smartphone className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-black text-white leading-none uppercase tracking-wider">Yeiya Leads</h1>
              <span className="text-cyan-400 text-[10px] font-bold uppercase tracking-[0.2em]">Panel Control</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="bg-emerald-500/20 px-2 py-1 rounded-full flex items-center gap-1.5 border border-emerald-500/30">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
              <span className="text-emerald-400 text-[9px] font-bold">LIVE</span>
            </div>
          </div>
        </div>

        {/* ── TABS (Pendientes / Seguimiento) ── */}
        <div className="flex bg-slate-800/50 p-1 rounded-2xl border border-slate-700">
          <button 
            onClick={() => setActiveTab('pending')}
            className={`flex-1 py-3 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${activeTab === 'pending' ? 'bg-white text-slate-900 shadow-lg' : 'text-slate-400'}`}
          >
            🔥 Pendientes
            {pendingCount > 0 && <span className="bg-amber-500 text-white text-[9px] px-1.5 py-0.5 rounded-full">{pendingCount}</span>}
          </button>
          <button 
            onClick={() => setActiveTab('followup')}
            className={`flex-1 py-3 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${activeTab === 'followup' ? 'bg-white text-slate-900 shadow-lg' : 'text-slate-400'}`}
          >
            ✅ Seguimiento
          </button>
        </div>
      </header>

      {/* ── Main Content Area ── */}
      <main className="flex-1 p-4 pb-24">
        {loading ? (
          <div className="h-40 flex flex-col items-center justify-center gap-3">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500"></div>
            <p className="text-xs text-gray-400 font-medium">Sincronizando con Firebase...</p>
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 border border-gray-100 shadow-sm">
              <CheckCircle2 className="text-gray-200 w-8 h-8" />
            </div>
            <p className="text-gray-500 font-bold text-sm">No hay leads en esta sección</p>
            <p className="text-gray-400 text-xs mt-1">¡Buen trabajo!</p>
          </div>
        ) : (
          <div className="max-w-md mx-auto">
            {filteredLeads.map(lead => (
              <LeadCard 
                key={lead.id} 
                lead={lead} 
                onToggleAttended={handleToggleAttended}
                onUpdateComment={(id, c) => updateDoc(doc(db, 'leads', id), { comment: c })}
                onUpdateService={(id, s) => updateDoc(doc(db, 'leads', id), { serviceInterest: s })}
                onUpdateContactDate={(id, d) => updateDoc(doc(db, 'leads', id), { contactDate: d })}
              />
            ))}
          </div>
        )}
      </main>

      {toast && <Toast lead={toast} onClose={() => setToast(null)} />}

      <style>{`
        @keyframes slide-in { from { transform: translateY(100%); } to { transform: translateY(0); } }
        .animate-slide-in { animation: slide-in 0.3s cubic-bezier(0.16, 1, 0.3, 1); }
      `}</style>
    </div>
  );
}