import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useStore } from '../store';
import { Link, useNavigate } from 'react-router-dom';

export default function ChatsList() {
  const { user } = useStore();
  const [chats, setChats] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    fetchChats();
  }, [user]);

  const fetchChats = async () => {
    try {
      const { data, error } = await supabase
        .from('chats')
        .select(`
          id,
          user1_id,
          user2_id
        `)
        .or(`user1_id.eq.${user?.uid},user2_id.eq.${user?.uid}`);

      if (error) throw error;
      
      // Obtener perfiles para los chats
      const enrichedChats = await Promise.all(data.map(async (chat) => {
        const otherUserId = chat.user1_id === user?.uid ? chat.user2_id : chat.user1_id;
        const { data: profile } = await supabase.from('profiles').select('*').eq('id', otherUserId).single();
        return { ...chat, otherUser: profile };
      }));

      setChats(enrichedChats);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white min-h-screen">
      <div className="px-4 py-4 border-b border-pink-100">
        <h1 className="text-2xl font-black text-gray-900">Mensajes</h1>
      </div>
      <div className="divide-y divide-pink-50">
        {chats.map(chat => (
          <Link key={chat.id} to={`/chat/${chat.id}`} className="flex items-center space-x-4 p-4 hover:bg-pink-50 transition-colors">
            <img src={chat.otherUser?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${chat.otherUser?.id}`} alt="Avatar" className="w-14 h-14 rounded-full border border-pink-200" />
            <div className="flex-1">
              <h3 className="font-bold text-gray-900">{chat.otherUser?.display_name}</h3>
              <p className="text-sm text-gray-500 truncate">@{chat.otherUser?.username}</p>
            </div>
          </Link>
        ))}
        {chats.length === 0 && (
          <div className="p-8 text-center text-gray-500">No tienes chats activos. ¡Conecta con alguien! 🌸</div>
        )}
      </div>
    </div>
  );
}
