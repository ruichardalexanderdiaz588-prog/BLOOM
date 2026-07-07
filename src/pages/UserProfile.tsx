import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useStore } from '../store';
import { MessageCircle, MoreVertical, MapPin, ArrowLeft, Heart } from 'lucide-react';
import toast from 'react-hot-toast';

export default function UserProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useStore();
  const [profile, setProfile] = useState<any>(null);
  const [postsCount, setPostsCount] = useState(0);

  useEffect(() => {
    if (id === user?.uid) {
      navigate('/profile', { replace: true });
    } else if (id) {
      loadProfile();
    }
  }, [id, user, navigate]);

  const loadProfile = async () => {
    const { data } = await supabase.from('profiles').select('*').eq('id', id).single();
    if (data) {
      setProfile(data);
    } else {
      toast.error("Perfil no encontrado o bloqueado");
      navigate('/');
    }
    const { count } = await supabase.from('posts').select('id', { count: 'exact' }).eq('user_id', id);
    setPostsCount(count || 0);
  };

  const startChat = async () => {
    if (!user) return toast.error("Inicia sesión primero");
    
    // Verificar si ya existe un chat
    const { data: existingChat } = await supabase
      .from('chats')
      .select('id')
      .or(`and(user1_id.eq.${user.uid},user2_id.eq.${id}),and(user1_id.eq.${id},user2_id.eq.${user.uid})`)
      .single();

    if (existingChat) {
      navigate(`/chat/${existingChat.id}`);
    } else {
      const { data: newChat, error } = await supabase.from('chats').insert({ user1_id: user.uid, user2_id: id }).select().single();
      if (error) return toast.error("Error al iniciar chat");
      navigate(`/chat/${newChat.id}`);
    }
  };

  if (!profile) return <div className="p-8 text-center text-pink-500 font-bold">Cargando perfil...</div>;

  const zodiacTag = profile.hashtags?.find((h: string) => h.startsWith('ZODIAC:'));
  const zodiac = zodiacTag ? zodiacTag.replace('ZODIAC:', '') : null;
  const filteredHashtags = profile.hashtags?.filter((h: string) => !h.startsWith('ZODIAC:') && !h.startsWith('DOB:')) || [];

  return (
    <div className="max-w-2xl mx-auto bg-gray-50 min-h-screen pb-20">
      <div className="h-40 bg-pink-300 relative bg-cover bg-center" style={{ backgroundImage: `url(${profile.banner_url || ''})` }}>
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 to-transparent"></div>
        <button onClick={() => navigate(-1)} className="absolute top-4 left-4 p-2.5 bg-black/20 hover:bg-black/40 rounded-full text-white backdrop-blur-sm transition">
          <ArrowLeft className="w-5 h-5" />
        </button>
      </div>
      
      <div className="px-5 pb-6 -mt-16 bg-white rounded-t-[2.5rem] shadow-[0_-10px_30px_rgba(0,0,0,0.08)] pt-2 relative">
        <div className="flex justify-between items-end">
          <img src={profile.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile.id}`} alt="Avatar" className="w-28 h-28 rounded-full border-4 border-white shadow-md bg-white object-cover" referrerPolicy="no-referrer" />
          <div className="flex space-x-3 mb-2">
            <button className="p-3 bg-gray-100 rounded-full text-gray-600 hover:bg-gray-200 transition-colors">
              <MoreVertical className="w-5 h-5" />
            </button>
            <button onClick={startChat} className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-400 hover:from-pink-600 hover:to-rose-500 text-white rounded-full font-bold shadow-lg shadow-pink-200 transition-all flex items-center hover:-translate-y-0.5">
              <MessageCircle className="w-5 h-5 mr-2" />
              Mensaje
            </button>
          </div>
        </div>
        
        <div className="mt-4">
          <h1 className="text-3xl font-black text-gray-900 leading-tight">{profile.display_name}</h1>
          <p className="text-pink-500 font-bold">@{profile.username}</p>
          
          <div className="flex items-center text-gray-500 text-sm mt-3 font-semibold bg-gray-50 inline-flex px-3 py-1.5 rounded-lg border border-gray-100">
            <MapPin className="w-4 h-4 mr-1.5 text-pink-400" /> {profile.country && profile.country !== 'Desconocido' ? profile.country : 'Planeta Tierra 🌍'}
          </div>

          <p className="mt-5 text-gray-800 text-[15px] font-medium leading-relaxed">{profile.bio}</p>

          <div className="flex flex-wrap gap-2 mt-5">
            {profile.show_age !== false && profile.age && <span className="text-xs bg-pink-50 text-pink-700 px-4 py-2 rounded-xl font-bold border border-pink-100">{profile.age} años</span>}
            {zodiac && <span className="text-xs bg-indigo-50 text-indigo-700 px-4 py-2 rounded-xl font-bold border border-indigo-100">{zodiac}</span>}
            {profile.show_gender !== false && profile.gender && <span className="text-xs bg-blue-50 text-blue-700 px-4 py-2 rounded-xl font-bold border border-blue-100">{profile.gender}</span>}
            {profile.show_orientation !== false && profile.sexual_orientation && <span className="text-xs bg-purple-50 text-purple-700 px-4 py-2 rounded-xl font-bold border border-purple-100">{profile.sexual_orientation}</span>}
          </div>

          {profile.looking_for && (
            <div className="mt-5 bg-gradient-to-r from-rose-50 to-pink-50 p-4 rounded-2xl border border-pink-100 flex items-center">
               <div className="bg-white p-2 rounded-full shadow-sm mr-3">
                 <Heart className="w-5 h-5 text-pink-500" />
               </div>
               <div>
                 <span className="text-xs text-pink-600 font-bold uppercase tracking-wider block">Buscando</span>
                 <span className="text-gray-900 font-bold">{profile.looking_for}</span>
               </div>
            </div>
          )}

          {profile.trending_topics && profile.trending_topics.length > 0 && (
            <div className="mt-5">
              <span className="text-xs text-gray-400 font-bold uppercase tracking-wider block mb-2">Intereses / Tendencias</span>
              <div className="flex flex-wrap gap-2">
                {profile.trending_topics.map((tag: string) => <span key={tag} className="text-xs bg-gray-100 text-gray-700 px-3 py-1.5 rounded-full font-semibold">{tag}</span>)}
              </div>
            </div>
          )}

          {filteredHashtags && filteredHashtags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold text-pink-500">
              {filteredHashtags.map((tag: string) => <span key={tag} className="hover:underline cursor-pointer">#{tag}</span>)}
            </div>
          )}

          <div className="flex items-center space-x-6 mt-8 border-t border-gray-100 pt-6">
             <div className="text-center">
               <span className="block font-black text-2xl text-gray-900">{postsCount}</span>
               <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">Publicaciones</span>
             </div>
          </div>
        </div>
      </div>
      
      <div className="mt-3 py-10 text-center text-gray-400 font-bold bg-white min-h-[50vh] border-y border-gray-100">
        ZONA DE PUBLICACIONES
      </div>
    </div>
  );
}
