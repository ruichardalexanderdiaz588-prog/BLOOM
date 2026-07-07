import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useStore } from '../store';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Search, MessageCircle, X, ShieldAlert, Ban, Frown, Flame, Navigation, AlertCircle, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'motion/react';
import { format, differenceInDays } from 'date-fns';
import { es } from 'date-fns/locale';

export default function Connect() {
  const { user } = useStore();
  const navigate = useNavigate();
  const [users, setUsers] = useState<any[]>([]);
  const [myLoc, setMyLoc] = useState<{lat: number, lng: number} | null>(null);
  
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [selectedUserPosts, setSelectedUserPosts] = useState<any[]>([]);
  const [postsTotal, setPostsTotal] = useState(0);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');

  useEffect(() => {
    // Pedir ubicación
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setMyLoc({ lat, lng });
          
          if (user) {
            fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`)
              .then(r => r.json())
              .then(async data => {
                const country = data.address?.city || data.address?.state || data.address?.country || 'Desconocido';
                await supabase.from('profiles').update({ lat, lng, country }).eq('id', user.uid);
              }).catch(() => {
                supabase.from('profiles').update({ lat, lng }).eq('id', user.uid);
              });
          }
        },
        () => {
          toast.error("No se pudo obtener tu ubicación");
        }
      );
    }
    fetchUsers();
  }, [user]);

  const fetchUsers = async () => {
    try {
      const { data, error } = await supabase.from('profiles').select('*');
      if (error) throw error;
      
      let filtered = data;
      if (user) {
        const { data: blocks } = await supabase.from('blocks').select('blocked_id').eq('blocker_id', user.uid);
        const blockedIds = blocks?.map(b => b.blocked_id) || [];
        filtered = data.filter(u => u.id !== user.uid && !blockedIds.includes(u.id));
      }
      setUsers(filtered || []);
    } catch (e) {
      console.error(e);
    }
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return null;
    const R = 6371; 
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((R * c).toFixed(1));
  };

  const handleUserClick = async (u: any) => {
    setSelectedUser(u);
    // Cargar posts
    const { data } = await supabase.from('posts').select('*').eq('user_id', u.id).order('created_at', { ascending: false }).limit(4);
    const { count } = await supabase.from('posts').select('id', { count: 'exact' }).eq('user_id', u.id);
    setSelectedUserPosts(data || []);
    setPostsTotal(count || 0);
  };

  const startChat = async () => {
    if (!user || !selectedUser) return toast.error("Inicia sesión primero");
    const { data: existingChat } = await supabase
      .from('chats')
      .select('id')
      .or(`and(user1_id.eq.${user.uid},user2_id.eq.${selectedUser.id}),and(user1_id.eq.${selectedUser.id},user2_id.eq.${user.uid})`)
      .single();

    if (existingChat) {
      navigate(`/chat/${existingChat.id}`);
    } else {
      const { data: newChat, error } = await supabase.from('chats').insert({ user1_id: user.uid, user2_id: selectedUser.id }).select().single();
      if (error) return toast.error("Error al iniciar chat");
      navigate(`/chat/${newChat.id}`);
    }
  };

  const handleBlock = async () => {
    if (!user || !selectedUser) return;
    try {
      await supabase.from('blocks').insert({ blocker_id: user.uid, blocked_id: selectedUser.id });
      toast.success("Usuario bloqueado y eliminado de tu mapa.");
      setSelectedUser(null);
      fetchUsers(); // Refresh map
    } catch (e) {
      toast.error("Error al bloquear");
    }
  };

  const handleReport = async () => {
    if (!user || !selectedUser) return;
    if (!reportReason) return toast.error("Escribe un motivo");
    try {
      await supabase.from('reports').insert({
        reporter_id: user.uid,
        reported_user_id: selectedUser.id,
        reason: reportReason
      });
      // Try to insert feedback to admin
      await supabase.from('feedbacks').insert({
        user_id: user.uid,
        content: `REPORTE DE USUARIO: ${selectedUser.username} (${selectedUser.id}). Motivo: ${reportReason}`
      });

      toast.success("Reporte enviado a administración.");
      setIsReportModalOpen(false);
      setReportReason('');
    } catch (e) {
      toast.error("Error al reportar");
    }
  };

  const getDistanceBadge = (dist: number) => {
    if (dist <= 5) return <span className="bg-red-500 text-white px-3 py-1 rounded-full text-xs font-black shadow-lg shadow-red-200 flex items-center gap-1"><Flame className="w-3 h-3"/> ¡MUY CERCA🔥!</span>;
    if (dist <= 10) return <span className="bg-gradient-to-r from-pink-500 to-rose-500 text-white px-3 py-1 rounded-full text-xs font-black shadow-lg shadow-pink-200 flex items-center gap-1"><Navigation className="w-3 h-3"/> ¡CERCA!</span>;
    if (dist <= 50) return <span className="bg-purple-500 text-white px-3 py-1 rounded-full text-xs font-black shadow-lg shadow-purple-200">NI LEJOS...NI CERCA😏</span>;
    return <span className="bg-gray-500 text-white px-3 py-1 rounded-full text-xs font-black shadow-lg flex items-center gap-1"><Frown className="w-3 h-3"/> LEJOS....:(</span>;
  };

  return (
    <div className="max-w-2xl mx-auto bg-pink-50 min-h-screen pb-20 relative">
      <div className="bg-white px-4 py-4 sticky top-0 z-10 shadow-sm flex items-center justify-between">
        <h1 className="text-xl font-black tracking-tight text-pink-600">Conecta (Mapa)</h1>
      </div>
      
      <div className="p-4">
        <div className="relative mb-6">
          <input type="text" placeholder="Buscar personas, hashtags..." className="w-full bg-white border border-pink-100 text-gray-800 rounded-full py-3 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-pink-300 shadow-sm font-medium" />
          <Search className="absolute left-4 top-3.5 w-5 h-5 text-pink-400" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          {users.map(u => {
            const distance = calculateDistance(myLoc?.lat || 0, myLoc?.lng || 0, u.lat, u.lng);
            return (
              <button key={u.id} onClick={() => handleUserClick(u)} className="bg-white rounded-3xl p-4 shadow-sm border border-pink-100 hover:shadow-md transition-all flex flex-col items-center text-center relative overflow-hidden group">
                <div className="absolute inset-0 bg-pink-500 opacity-0 group-hover:opacity-5 transition-opacity"></div>
                <img src={u.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.id}`} alt="Avatar" className="w-20 h-20 rounded-full mb-3 border-4 border-pink-50 object-cover" referrerPolicy="no-referrer" />
                <h3 className="font-bold text-gray-900 line-clamp-1">{u.display_name}</h3>
                
                <div className="mt-auto pt-3 flex items-center justify-center text-xs text-gray-400">
                  <MapPin className="w-3 h-3 mr-1 text-pink-500" />
                  {distance !== null ? `${distance} km` : (u.country && u.country !== 'Desconocido' ? u.country : 'Planeta Tierra 🌍')}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tarjeta Modal Premium */}
      <AnimatePresence>
        {selectedUser && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              className="bg-gradient-to-br from-white to-pink-50 w-full max-w-sm rounded-[2.5rem] shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Logo Watermark */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-9xl font-black text-pink-500/5 rotate-[-15deg] pointer-events-none select-none">
                BLOOM
              </div>

              {/* Header */}
              <div className="relative p-6 pb-0 flex flex-col items-center text-center z-10">
                <button onClick={() => setSelectedUser(null)} className="absolute top-4 right-4 p-2 bg-white rounded-full text-gray-400 shadow-sm hover:text-gray-600 transition-colors">
                  <X className="w-5 h-5" />
                </button>
                
                <div className="relative">
                  <img src={selectedUser.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${selectedUser.id}`} alt="Avatar" className="w-28 h-28 rounded-full border-4 border-white shadow-lg object-cover" referrerPolicy="no-referrer" />
                  {differenceInDays(new Date(), new Date(selectedUser.created_at)) <= 2 && (
                    <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-gradient-to-r from-amber-400 to-orange-500 text-white text-[10px] font-black px-3 py-1 rounded-full shadow-md whitespace-nowrap border border-white">
                      ¡NUEVO EN BLOOM!
                    </div>
                  )}
                </div>

                <h2 className="mt-4 text-2xl font-black text-gray-900">{selectedUser.display_name}</h2>
                <p className="text-pink-500 font-bold text-sm mb-2">@{selectedUser.username}</p>
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-4">
                  Miembro desde {format(new Date(selectedUser.created_at), "d 'de' MMMM yyyy", { locale: es })}
                </p>

                {/* Location & Distance */}
                <div className="w-full bg-white rounded-2xl p-4 shadow-sm border border-pink-100 flex flex-col items-center gap-3">
                  <div className="flex items-center text-gray-700 font-semibold text-sm">
                    <MapPin className="w-4 h-4 mr-1 text-pink-500" /> 
                    {selectedUser.country && selectedUser.country !== 'Desconocido' ? selectedUser.country : 'Planeta Tierra 🌍'}
                  </div>
                  
                  {myLoc && selectedUser.lat && selectedUser.lng && (
                    <div className="flex flex-col items-center gap-2 w-full pt-3 border-t border-gray-50">
                      <span className="text-xs font-bold text-gray-400">{calculateDistance(myLoc.lat, myLoc.lng, selectedUser.lat, selectedUser.lng)} kilómetros de distancia</span>
                      {getDistanceBadge(calculateDistance(myLoc.lat, myLoc.lng, selectedUser.lat, selectedUser.lng) || 999)}
                    </div>
                  )}
                </div>

                <div className="w-full mt-4 flex gap-2">
                  <button onClick={startChat} className="flex-1 bg-gradient-to-r from-pink-500 to-rose-500 text-white py-3 rounded-2xl font-bold shadow-lg shadow-pink-200 flex items-center justify-center gap-2 hover:opacity-90 transition-opacity">
                    <MessageCircle className="w-5 h-5" />
                    Enviar Mensaje
                  </button>
                </div>
              </div>

              {/* Posts Preview */}
              <div className="flex-1 overflow-y-auto p-6 z-10">
                <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3">Publicaciones Recientes</h4>
                
                {selectedUserPosts.length === 0 ? (
                  <div className="text-center text-sm text-gray-500 italic">No hay publicaciones.</div>
                ) : (
                  <div className="space-y-3 relative">
                    {selectedUserPosts.slice(0, 3).map((p, idx) => (
                      <div key={p.id} className="bg-white p-3 rounded-2xl shadow-sm border border-pink-50">
                        <p className="text-sm text-gray-800 line-clamp-2">{p.content}</p>
                        {p.images && p.images.length > 0 && (
                          <div className="mt-2 h-20 rounded-xl overflow-hidden">
                            <img src={p.images[0]} className="w-full h-full object-cover" alt="Post" />
                          </div>
                        )}
                      </div>
                    ))}

                    {/* Ver más si hay más de 3 */}
                    {postsTotal > 3 && (
                      <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-pink-50 via-pink-50/80 to-transparent flex items-end justify-center pb-2">
                         <button onClick={() => navigate(`/user/${selectedUser.id}`)} className="bg-gray-900 text-white px-5 py-2.5 rounded-full font-bold text-sm shadow-xl flex items-center gap-2 hover:scale-105 transition-transform">
                           VER MÁS DE {selectedUser.username.toUpperCase()} <ChevronRight className="w-4 h-4"/>
                         </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="p-4 bg-white border-t border-pink-100 flex justify-between z-10 gap-2">
                <button onClick={() => setIsReportModalOpen(true)} className="flex-1 py-2 rounded-xl text-xs font-bold text-gray-500 hover:bg-gray-50 flex items-center justify-center gap-1 transition-colors">
                  <AlertCircle className="w-4 h-4" /> Reportar
                </button>
                <button onClick={handleBlock} className="flex-1 py-2 rounded-xl text-xs font-bold text-red-500 hover:bg-red-50 flex items-center justify-center gap-1 transition-colors">
                  <Ban className="w-4 h-4" /> Bloquear
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Report Modal */}
      <AnimatePresence>
        {isReportModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          >
            <div className="bg-white w-full max-w-xs rounded-3xl p-6 shadow-2xl relative">
              <button onClick={() => setIsReportModalOpen(false)} className="absolute top-4 right-4 p-1 text-gray-400 hover:text-gray-600"><X className="w-5 h-5"/></button>
              <div className="flex items-center gap-2 text-red-500 mb-4">
                <ShieldAlert className="w-6 h-6" />
                <h3 className="font-black text-lg text-gray-900">Reportar Usuario</h3>
              </div>
              <textarea 
                value={reportReason} onChange={e => setReportReason(e.target.value)}
                placeholder="Motivo del reporte..."
                className="w-full bg-gray-50 border-0 rounded-xl p-3 text-sm focus:ring-2 focus:ring-red-200 mb-4 resize-none h-24"
              />
              <button onClick={handleReport} className="w-full bg-red-500 text-white font-bold py-3 rounded-xl shadow-lg hover:bg-red-600">
                Enviar Reporte
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
