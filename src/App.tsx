import React, { useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, query, doc, updateDoc, setDoc } from 'firebase/firestore';
import { db, messaging, getToken, onMessage, VAPID_KEY } from './firebase';
import { Mail, Phone, MessageSquare, Send, CheckCircle2, Circle, Bell, BellOff, Smartphone, Clock, User, Briefcase, Calendar, ChevronRight, LayoutGrid, List, Play } from 'lucide-react';

interface Lead {
  id: string;
  name?: string;
  phone?: string;
  clientName?: string;
  phoneNumber?: string;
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

const SERVICE_OPTIONS = ["Página web", "Bot", "Automatización", "Análisis de datos", "Cursos", "App"];

function formatSafeDate(ts: any): string {
  if (!ts) return 'Sin fecha';
  try {
    const d = ts?.seconds ? new Date(ts.seconds * 1000) : (typeof ts === 'string' ? new Date(ts) : null);
    if (!d || isNaN(d.getTime())) return '—';
    return d.toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch (e) { return '—'; }
}

const NTFY_URL = 'https://ntfy.sh/yeiya-leads-secure-7x2w9q-patycabrera-2026';

async function sendNtfy(title: string, message: string) {
  try {
    await fetch(NTFY_URL, {
      method: 'POST',
      body: message,
      headers: { 'Title': title, 'Priority': 'high', 'Tags': 'bell,tada' }
    });
    return true;
  } catch (e) {
    console.error("Ntfy error:", e);
    return false;
  }
}

// ─── Desktop Table Component ────────────────────────────────────────────────
function DesktopTable({ leads, onToggleAttended, onUpdateComment, onUpdateService, onUpdateContactDate }: any) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-50 border-b border-gray-200 text-[10px] uppercase tracking-wider text-gray-500 font-bold">
          <tr>
            <th className="px-4 py-3 text-center w-20">Estado</th>
            <th className="px-4 py-3">Lead</th>
            <th className="px-4 py-3">Contacto</th>
            <th className="px-4 py-3">Interés / Comentario</th>
            <th className="px-4 py-3">Servicio</th>
            <th className="px-4 py-3">Cita</th>
            <th className="px-4 py-3 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {leads.map((lead: Lead) => (
            <tr key={lead.id} className={`hover:bg-gray-50 transition-colors ${lead.attended ? 'bg-emerald-50/30' : ''}`}>
              <td className="px-4 py-4 text-center">
                <button onClick={() => onToggleAttended(lead.id, !!lead.attended)} className="p-1">
                  {lead.attended ? <CheckCircle2 className="w-6 h-6 text-emerald-500" /> : <Circle className="w-6 h-6 text-gray-300" />}
                </button>
              </td>
              <td className="px-4 py-4">
                <div className="font-bold text-gray-900 text-sm">{lead.displayName}</div>
                <div className="text-[10px] text-gray-400">{formatSafeDate(lead.timestamp)}</div>
              </td>
              <td className="px-4 py-4">
                <div className="text-xs text-gray-600 space-y-0.5">
                  <div className="flex items-center gap-1.5"><Mail className="w-3 h-3" /> {lead.email}</div>
                  <div className="flex items-center gap-1.5"><Phone className="w-3 h-3" /> {lead.displayPhone}</div>
                </div>
              </td>
              <td className="px-4 py-4 max-w-xs">
                <p className="text-xs text-gray-600 italic line-clamp-1">"{lead.requirement || '—'}"</p>
                <textarea 
                  className="w-full mt-2 text-[11px] border border-gray-100 rounded p-1.5 bg-gray-50 focus:bg-white outline-none"
                  placeholder="Nota interna..."
                  rows={1}
                  defaultValue={lead.comment || ''}
                  onBlur={(e) => e.target.value !== lead.comment && onUpdateComment(lead.id, e.target.value)}
                />
              </td>
              <td className="px-4 py-4">
                <select className="text-[11px] border-gray-100 rounded p-1" value={lead.serviceInterest || ''} onChange={(e) => onUpdateService(lead.id, e.target.value)}>
                  <option value="">Servicio...</option>
                  {SERVICE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </td>
              <td className="px-4 py-4">
                <input type="date" className="text-[11px] border-gray-100 rounded p-1" value={lead.contactDate || ''} onChange={(e) => onUpdateContactDate(lead.id, e.target.value)} />
              </td>
              <td className="px-4 py-4 text-right">
                <div className="flex gap-2 justify-end">
                  {lead.displayPhone !== '—' && (
                    <a href={`https://wa.me/${lead.displayPhone.replace(/\D/g, '')}`} target="_blank" className="p-2 bg-emerald-500 text-white rounded-lg shadow-sm hover:bg-emerald-600 transition-colors">
                      <Send className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Compact Mobile Card Component ──────────────────────────────────────────
function LeadCardCompact({ lead, onToggleAttended, onUpdateComment, onUpdateService, onUpdateContactDate }: any) {
  return (
    <div className={`bg-white rounded-xl p-3 mb-2 shadow-sm border ${lead.attended ? 'border-emerald-100 bg-emerald-50/10' : 'border-gray-100'}`}>
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center font-bold text-slate-500 text-sm">
            {lead.displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <h3 className="font-bold text-gray-900 text-sm leading-none">{lead.displayName}</h3>
            <span className="text-[9px] text-gray-400 mt-1 block">{formatSafeDate(lead.timestamp)}</span>
          </div>
        </div>
        <button onClick={() => onToggleAttended(lead.id, !!lead.attended)} className="p-1">
          {lead.attended ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <Circle className="w-5 h-5 text-gray-300" />}
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-2">
        <div className="text-[10px] bg-slate-50 px-2 py-1 rounded flex items-center gap-1 border border-slate-100">
          <Phone className="w-2.5 h-2.5 text-cyan-500" /> {lead.displayPhone}
        </div>
        {lead.serviceInterest && (
          <div className="text-[10px] bg-cyan-50 text-cyan-700 px-2 py-1 rounded border border-cyan-100">
            {lead.serviceInterest}
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <a href={`https://wa.me/${lead.displayPhone.replace(/\D/g, '')}`} target="_blank" className="flex-1 bg-[#25D366] text-white py-2 rounded-lg flex items-center justify-center gap-2 font-bold text-xs">
          <Send className="w-3 h-3" /> WhatsApp
        </a>
        <a href={`tel:${lead.displayPhone}`} className="bg-slate-100 text-slate-600 px-3 rounded-lg flex items-center"><Phone className="w-4 h-4" /></a>
      </div>
    </div>
  );
}

export default function App() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'pending' | 'followup'>('pending');
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [testStatus, setTestStatus] = useState<'idle' | 'sending' | 'ok' | 'error'>('idle');

  const knownLeadIds = useRef<Set<string>>(new Set());
  const isFirstLoad = useRef(true);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'leads'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const leadsData: Lead[] = [];
      snapshot.forEach((d) => {
        const data = d.data();
        const displayName = data.clientName || data.name || 'Sin nombre';
        const displayPhone = data.phoneNumber || data.phone || '—';
        leadsData.push({
          id: d.id, ...data, displayName, displayPhone, email: data.email || '—'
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
            sendNtfy(`🔔 ¡Nuevo Lead: ${lead.displayName}!`, `📱 ${lead.displayPhone}\n📧 ${lead.email}\n💡 ${lead.requirement || 'Servicios'}`);
          }
        });
      }

      knownLeadIds.current = new Set(leadsData.map(l => l.id));
      isFirstLoad.current = false;
      setLeads(leadsData);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const runTest = async () => {
    setTestStatus('sending');
    const ok = await sendNtfy("🧪 Prueba de Sistema", "Si ves esto, tu configuración de notificaciones es correcta. ✅");
    setTestStatus(ok ? 'ok' : 'error');
    setTimeout(() => setTestStatus('idle'), 3000);
  };

  const filteredLeads = leads.filter(l => activeTab === 'pending' ? !l.attended : l.attended);
  const pendingCount = leads.filter(l => !l.attended).length;

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans">
      <header className="bg-slate-900 pt-5 pb-3 px-4 sticky top-0 z-50 shadow-xl">
        <div className="flex justify-between items-center mb-4 max-w-[1400px] mx-auto">
          <div className="flex items-center gap-2">
            <Smartphone className="text-cyan-400 w-5 h-5" />
            <h1 className="text-white font-black text-sm uppercase tracking-tighter">Yeiya Gestor</h1>
          </div>
          
          <button 
            onClick={runTest}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1.5 transition-all border ${
              testStatus === 'sending' ? 'bg-slate-700 text-slate-400 border-slate-600' :
              testStatus === 'ok' ? 'bg-emerald-500 text-white border-emerald-400' :
              testStatus === 'error' ? 'bg-red-500 text-white border-red-400' :
              'bg-cyan-500/10 text-cyan-400 border-cyan-500/30 hover:bg-cyan-500/20'
            }`}
          >
            <Play className="w-3 h-3" /> {testStatus === 'idle' ? 'PROBAR NOTIF' : testStatus.toUpperCase()}
          </button>
        </div>

        <div className="flex bg-slate-800/40 p-1 rounded-xl border border-slate-700 max-w-sm mx-auto">
          <button onClick={() => setActiveTab('pending')} className={`flex-1 py-2 rounded-lg text-[11px] font-bold transition-all ${activeTab === 'pending' ? 'bg-white text-slate-900' : 'text-slate-400'}`}>
            🔥 PENDIENTES {pendingCount > 0 && `(${pendingCount})`}
          </button>
          <button onClick={() => setActiveTab('followup')} className={`flex-1 py-2 rounded-lg text-[11px] font-bold transition-all ${activeTab === 'followup' ? 'bg-white text-slate-900' : 'text-slate-400'}`}>
            ✅ SEGUIMIENTO
          </button>
        </div>
      </header>

      <main className="flex-1 p-3 md:p-6 max-w-[1400px] mx-auto w-full">
        {loading ? (
          <div className="py-20 text-center"><div className="animate-spin h-6 w-6 border-2 border-cyan-500 border-t-transparent rounded-full mx-auto"></div></div>
        ) : filteredLeads.length === 0 ? (
          <div className="py-20 text-center text-gray-400 text-xs font-bold uppercase tracking-widest">Sin registros</div>
        ) : isMobile ? (
          <div className="max-w-md mx-auto">
            {filteredLeads.map(l => (
              <LeadCardCompact key={l.id} lead={l} 
                onToggleAttended={(id: string, s: boolean) => updateDoc(doc(db, 'leads', id), { attended: !s })}
                onUpdateComment={(id: string, c: string) => updateDoc(doc(db, 'leads', id), { comment: c })}
                onUpdateService={(id: string, s: string) => updateDoc(doc(db, 'leads', id), { serviceInterest: s })}
                onUpdateContactDate={(id: string, d: string) => updateDoc(doc(db, 'leads', id), { contactDate: d })}
              />
            ))}
          </div>
        ) : (
          <DesktopTable leads={filteredLeads} 
            onToggleAttended={(id: string, s: boolean) => updateDoc(doc(db, 'leads', id), { attended: !s })}
            onUpdateComment={(id: string, c: string) => updateDoc(doc(db, 'leads', id), { comment: c })}
            onUpdateService={(id: string, s: string) => updateDoc(doc(db, 'leads', id), { serviceInterest: s })}
            onUpdateContactDate={(id: string, d: string) => updateDoc(doc(db, 'leads', id), { contactDate: d })}
          />
        )}
      </main>
    </div>
  );
}