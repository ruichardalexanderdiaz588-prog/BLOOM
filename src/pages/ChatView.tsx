import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase, uploadMedia } from '../lib/supabase';
import { useStore } from '../store';
import { Image, MapPin, Send, ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';

export default function ChatView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user } = useStore();
  const [messages, setMessages] = useState<any[]>([]);
  const [content, setContent] = useState('');
  const [otherUser, setOtherUser] = useState<any>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user || !id) return;
    loadChat();

    const channel = supabase
      .channel(`chat:${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `chat_id=eq.${id}` }, 
        (payload) => {
          setMessages(prev => [...prev, payload.new]);
          if (payload.new.sender_id !== user.uid) {
            // Marcar como leído
            supabase.from('messages').update({ status: 'leido' }).eq('id', payload.new.id).then();
          }
        }
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `chat_id=eq.${id}` },
        (payload) => {
          setMessages(prev => prev.map(m => m.id === payload.new.id ? payload.new : m));
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id, user]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadChat = async () => {
    // Info del chat
    const { data: chat } = await supabase.from('chats').select('*').eq('id', id).single();
    if (!chat) return;
    const otherId = chat.user1_id === user?.uid ? chat.user2_id : chat.user1_id;
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', otherId).single();
    setOtherUser(profile);

    // Mensajes
    const { data: msgs } = await supabase.from('messages').select('*').eq('chat_id', id).order('created_at', { ascending: true });
    setMessages(msgs?.filter(m => !m.deleted_for?.includes(user?.uid)) || []);
    
    // Marcar mis no leídos como leídos
    const unread = msgs?.filter(m => m.sender_id !== user?.uid && m.status !== 'leido');
    if (unread && unread.length > 0) {
      await Promise.all(unread.map(m => supabase.from('messages').update({ status: 'leido' }).eq('id', m.id)));
    }
  };

  const handleSend = async () => {
    if (!content.trim() || !user) return;
    if (content.length > 300) return toast.error("Máximo 300 caracteres");
    
    const tempId = `temp-${Date.now()}`;
    const newMsg = { id: tempId, chat_id: id, sender_id: user.uid, content, status: 'enviando', created_at: new Date().toISOString() };
    setMessages(prev => [...prev, newMsg]);
    setContent('');

    try {
      const { data, error } = await supabase.from('messages').insert({
        chat_id: id,
        sender_id: user.uid,
        content,
        status: 'enviado'
      }).select().single();
      
      if (error) throw error;
      setMessages(prev => prev.map(m => m.id === tempId ? data : m));
    } catch (e) {
      toast.error("Error al enviar");
      setMessages(prev => prev.filter(m => m.id !== tempId));
    }
  };

  const sendLocation = () => {
    if (window.confirm(t('location_warning'))) {
      navigator.geolocation.getCurrentPosition(async (pos) => {
        await supabase.from('messages').insert({
          chat_id: id,
          sender_id: user?.uid,
          location: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          status: 'enviado'
        });
      });
    }
  };

  const deleteMessage = async (msgId: string, forEveryone: boolean) => {
    if (forEveryone) {
      await supabase.from('messages').delete().eq('id', msgId);
      setMessages(prev => prev.filter(m => m.id !== msgId));
    } else {
      const msg = messages.find(m => m.id === msgId);
      const newDeletedFor = [...(msg.deleted_for || []), user?.uid];
      await supabase.from('messages').update({ deleted_for: newDeletedFor }).eq('id', msgId);
      setMessages(prev => prev.filter(m => m.id !== msgId));
    }
  };

  return (
    <div className="flex flex-col h-screen max-w-2xl mx-auto bg-gray-50 pb-16">
      <div className="bg-white px-4 py-3 border-b flex items-center shadow-sm z-10 sticky top-0">
        <button onClick={() => navigate(-1)} className="mr-3 text-pink-500"><ArrowLeft /></button>
        <img src={otherUser?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg`} alt="Avatar" className="w-10 h-10 rounded-full" />
        <div className="ml-3">
          <div className="font-bold text-gray-900">{otherUser?.display_name || 'Cargando...'}</div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-pink-50/30">
        {messages.map(msg => {
          const isMine = msg.sender_id === user?.uid;
          return (
            <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[75%] px-4 py-2 rounded-2xl relative group ${isMine ? 'bg-pink-500 text-white rounded-tr-none' : 'bg-white text-gray-800 rounded-tl-none shadow-sm'}`}>
                {msg.content && <p className="whitespace-pre-wrap break-words">{msg.content}</p>}
                {msg.location && (
                  <div className="flex items-center p-2 bg-black/10 rounded-lg mt-1">
                    <MapPin className="w-4 h-4 mr-1" /> Ubicación compartida
                  </div>
                )}
                
                {/* Delete Menu */}
                <div className="hidden group-hover:flex absolute top-0 -left-20 bg-white shadow-md rounded-lg p-1 space-x-1 border">
                   <button onClick={() => deleteMessage(msg.id, false)} className="text-[10px] p-1 text-gray-600 hover:bg-gray-100">Yo</button>
                   {isMine && <button onClick={() => deleteMessage(msg.id, true)} className="text-[10px] p-1 text-red-600 hover:bg-red-50">Todos</button>}
                </div>
              </div>
              <div className="text-[10px] text-gray-400 mt-1 flex items-center space-x-1">
                <span>{new Date(msg.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                {isMine && (
                  <span className={msg.status === 'leido' ? 'text-blue-500' : 'text-gray-400'}>
                    {msg.status === 'enviando' ? t('sending') : msg.status === 'leido' ? t('read') : t('sent')}
                  </span>
                )}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="bg-white p-3 border-t flex items-center space-x-2">
        <button onClick={sendLocation} className="p-2 text-pink-500 hover:bg-pink-50 rounded-full transition-colors"><MapPin className="w-6 h-6" /></button>
        <input 
          type="text" 
          value={content}
          onChange={e => setContent(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          placeholder="Escribe un mensaje..."
          maxLength={300}
          className="flex-1 bg-pink-50 border-none rounded-full px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-pink-300"
        />
        <button onClick={handleSend} disabled={!content.trim()} className="p-2 bg-pink-600 text-white rounded-full disabled:bg-gray-300 transition-colors">
          <Send className="w-5 h-5 ml-1" />
        </button>
      </div>
    </div>
  );
}
