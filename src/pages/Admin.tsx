import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useStore } from '../store';
import { Shield, Mail, AlertTriangle, Bug, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

export default function Admin() {
  const { user } = useStore();
  const navigate = useNavigate();
  const [feedbacks, setFeedbacks] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Solo richardalexanderdiaz0@gmail.com
  useEffect(() => {
    if (!user) return;
    if (user.email !== 'richardalexanderdiaz0@gmail.com') {
      toast.error("Acceso denegado. Área exclusiva de administración.");
      navigate('/');
      return;
    }
    fetchData();
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [feedData, repData] = await Promise.all([
        supabase.from('feedbacks').select('*, profiles:user_id(username, email, display_name)').order('created_at', { ascending: false }),
        supabase.from('reports').select('*, reporter:reporter_id(username, email), reported:reported_user_id(username, email)').order('created_at', { ascending: false })
      ]);
      setFeedbacks(feedData.data || []);
      setReports(repData.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const deleteFeedback = async (id: string) => {
    await supabase.from('feedbacks').delete().eq('id', id);
    fetchData();
  };

  if (!user || user.email !== 'richardalexanderdiaz0@gmail.com') return null;

  return (
    <div className="max-w-4xl mx-auto bg-gray-50 min-h-screen pb-20">
      <div className="bg-gray-900 px-6 py-8 text-white sticky top-0 z-10 shadow-lg">
        <div className="flex items-center gap-3 mb-2">
          <Shield className="w-8 h-8 text-pink-500" />
          <h1 className="text-3xl font-black">Panel de Administración</h1>
        </div>
        <p className="text-gray-400 font-medium text-sm">Bienvenido, Richard. Aquí puedes gestionar los reportes y feedback de la comunidad BLOOM.</p>
      </div>

      <div className="p-6 space-y-8">
        
        {/* Feedbacks / Bugs */}
        <section>
          <div className="flex items-center gap-2 mb-4">
             <Bug className="w-6 h-6 text-pink-500" />
             <h2 className="text-xl font-black text-gray-900">Mensajes de Usuarios (Feedback/Bugs)</h2>
          </div>
          
          <div className="grid gap-4">
            {feedbacks.length === 0 ? <p className="text-gray-500">No hay mensajes recientes.</p> : null}
            {feedbacks.map(f => (
              <div key={f.id} className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 relative">
                <button onClick={() => deleteFeedback(f.id)} className="absolute top-4 right-4 p-2 text-gray-400 hover:text-red-500 transition-colors">
                  <Trash2 className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2 mb-2">
                  <Mail className="w-4 h-4 text-gray-400" />
                  <span className="font-bold text-sm text-gray-900">{f.profiles?.display_name || 'Usuario desconocido'}</span>
                  <span className="text-xs text-gray-500">({f.profiles?.email})</span>
                  <span className="text-xs text-gray-400 ml-auto mr-8">{formatDistanceToNow(new Date(f.created_at), { addSuffix: true, locale: es })}</span>
                </div>
                <div className="bg-gray-50 p-4 rounded-xl text-gray-800 text-sm whitespace-pre-wrap border border-gray-100">
                  {f.content}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Reportes de Moderación */}
        <section>
          <div className="flex items-center gap-2 mb-4">
             <AlertTriangle className="w-6 h-6 text-orange-500" />
             <h2 className="text-xl font-black text-gray-900">Reportes de Moderación</h2>
          </div>
          
          <div className="grid gap-4">
            {reports.length === 0 ? <p className="text-gray-500">No hay reportes de moderación.</p> : null}
            {reports.map(r => (
              <div key={r.id} className="bg-white rounded-2xl p-5 shadow-sm border border-orange-100">
                <div className="flex items-center gap-2 mb-3 border-b border-gray-50 pb-3">
                  <span className="text-xs font-bold text-gray-500 uppercase">Reportado por:</span>
                  <span className="font-bold text-sm text-gray-900">{r.reporter?.username} ({r.reporter?.email})</span>
                  <span className="text-xs text-gray-400 ml-auto">{formatDistanceToNow(new Date(r.created_at), { addSuffix: true, locale: es })}</span>
                </div>
                
                <div className="mb-2">
                  <span className="text-xs font-bold text-red-500 uppercase block mb-1">Usuario Acusado:</span>
                  <span className="font-bold text-lg text-gray-900">{r.reported?.username} ({r.reported?.email})</span>
                </div>

                <div className="bg-orange-50 p-4 rounded-xl text-orange-900 text-sm border border-orange-100">
                  <span className="font-bold block mb-1">Motivo del reporte:</span>
                  {r.reason}
                </div>
              </div>
            ))}
          </div>
        </section>

      </div>
    </div>
  );
}
