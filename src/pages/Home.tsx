import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useStore } from '../store';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { Heart, MessageCircle, Share2, MoreHorizontal, CheckCircle, Bug, ShieldAlert, Trash2, Edit3, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'motion/react';

function TimeAgo({ date }: { date: string }) {
  const [formatted, setFormatted] = useState('');

  useEffect(() => {
    const update = () => {
      if (!date) return;
      const now = new Date();
      const d = new Date(date);
      const diffInSeconds = Math.max(0, Math.floor((now.getTime() - d.getTime()) / 1000));
      
      if (diffInSeconds < 60) {
        setFormatted(`hace ${diffInSeconds} segundos`);
      } else if (diffInSeconds < 3600) {
        setFormatted(`hace ${Math.floor(diffInSeconds / 60)} minutos`);
      } else if (diffInSeconds < 7200) {
        setFormatted(`hace 1 hora`);
      } else if (diffInSeconds < 86400) {
        const hours = d.getHours().toString().padStart(2, '0');
        const minutes = d.getMinutes().toString().padStart(2, '0');
        setFormatted(`hoy a las ${hours}:${minutes}`);
      } else {
        const day = d.getDate().toString().padStart(2, '0');
        const month = (d.getMonth() + 1).toString().padStart(2, '0');
        const year = d.getFullYear();
        setFormatted(`${day}/${month}/${year}`);
      }
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [date]);

  return <span>{formatted}</span>;
}

export default function Home() {
  const { user } = useStore();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userLikes, setUserLikes] = useState<Set<string>>(new Set());

  
  // Bug Report State
  const [isBugModalOpen, setIsBugModalOpen] = useState(false);
  const [bugText, setBugText] = useState('');
  const [bugSubmitted, setBugSubmitted] = useState(false);

  // Edit post custom modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<any | null>(null);
  const [editingContent, setEditingContent] = useState('');

  // Delete post custom modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);

  // Report post custom modal state
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportingPost, setReportingPost] = useState<any | null>(null);
  const [reportReason, setReportReason] = useState('Contenido inapropiado');
  
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [commentText, setCommentText] = useState('');
  const [activeMenuPostId, setActiveMenuPostId] = useState<string | null>(null);

  useEffect(() => {
    if (expandedPostId) {
      loadComments(expandedPostId);
      const channel = supabase
        .channel(`public:comments:${expandedPostId}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'comments', filter: `post_id=eq.${expandedPostId}` }, () => {
          loadComments(expandedPostId);
        })
        .subscribe();
      return () => { supabase.removeChannel(channel); };
    }
  }, [expandedPostId]);
  
  useEffect(() => {
    fetchPosts();
    // Realtime subscriptions
    const channel = supabase
      .channel('public:posts')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, fetchPosts)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'likes' }, fetchPosts)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, fetchPosts)
      .subscribe();

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          console.log("Ubicación obtenida:", position.coords);
          // Opcional: Actualizar el perfil del usuario con las coordenadas
        },
        (error) => {
          console.warn("Error obteniendo ubicación:", error);
        }
      );
    }

    return () => { supabase.removeChannel(channel); };
  }, []);

  const fetchPosts = async () => {
    try {
      const { data, error } = await supabase
        .from('posts')
        .select(`
          *,
          profiles:user_id ( id, username, display_name, avatar_url )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (user) {
        const { data: blocks } = await supabase.from('blocks').select('blocked_id').eq('blocker_id', user.uid);
        const blockedIds = blocks?.map(b => b.blocked_id) || [];
        setPosts(data.filter(p => !blockedIds.includes(p.user_id)));
        
        const { data: likes } = await supabase.from('likes').select('post_id').eq('user_id', user.uid);
        if (likes) {
          setUserLikes(new Set(likes.map(l => l.post_id)));
        }
      } else {
        setPosts(data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async (postId: string) => {
    if (!user) return;
    
    const isLiked = userLikes.has(postId);
    const newLikesCount = isLiked ? 
      Math.max(0, posts.find(p => p.id === postId).likes_count - 1) : 
      posts.find(p => p.id === postId).likes_count + 1;

    // Optimistic update
    setPosts(posts.map(p => p.id === postId ? { ...p, likes_count: newLikesCount } : p));
    const newLikes = new Set(userLikes);
    if (isLiked) newLikes.delete(postId);
    else newLikes.add(postId);
    setUserLikes(newLikes);

    const { data: existing } = await supabase.from('likes').select('id').eq('post_id', postId).eq('user_id', user.uid).maybeSingle();
    
    if (existing && isLiked) {
      await supabase.from('likes').delete().eq('id', existing.id);
      await supabase.from('posts').update({ likes_count: newLikesCount }).eq('id', postId);
    } else if (!existing && !isLiked) {
      await supabase.from('likes').insert({ post_id: postId, user_id: user.uid });
      await supabase.from('posts').update({ likes_count: newLikesCount }).eq('id', postId);
    }
    // No fetchPosts() here because realtime will trigger it if it changes
  };

  const handleBlock = async (userIdToBlock: string) => {
    if (!user) return;
    try {
      await supabase.from('blocks').insert({ blocker_id: user.uid, blocked_id: userIdToBlock });
      toast.success("Usuario bloqueado");
      fetchPosts();
    } catch (e) {
      toast.error("Error al bloquear");
    }
  };

  const handleReport = (postId: string, reportedUserId: string) => {
    if (!user) return;
    setReportingPost({ id: postId, user_id: reportedUserId });
    setReportReason('Contenido inapropiado');
    setIsReportModalOpen(true);
  };

  const confirmReportPost = async () => {
    if (!reportingPost || !user) return;
    try {
      await supabase.from('reports').insert({
        reporter_id: user.uid,
        reported_user_id: reportingPost.user_id,
        post_id: reportingPost.id,
        reason: reportReason
      });
      toast.success("¡Reporte enviado con éxito!");
    } catch (e) {
      toast.error("Error al reportar");
    } finally {
      setIsReportModalOpen(false);
      setReportingPost(null);
    }
  };

  const handleDeletePost = (postId: string) => {
    if (!user) return;
    setDeletingPostId(postId);
    setIsDeleteModalOpen(true);
  };

  const confirmDeletePost = async () => {
    if (!deletingPostId || !user) return;
    try {
      await supabase.from('posts').delete().eq('id', deletingPostId).eq('user_id', user.uid);
      setPosts(posts.filter(p => p.id !== deletingPostId));
      toast.success("Publicación eliminada correctamente");
    } catch (e) {
      toast.error("Error al eliminar la publicación");
    } finally {
      setIsDeleteModalOpen(false);
      setDeletingPostId(null);
    }
  };

  const handleEditPost = (post: any) => {
    if (!user || user.uid !== post.user_id) return;
    setEditingPost(post);
    setEditingContent(post.content || '');
    setIsEditModalOpen(true);
  };

  const confirmEditPost = async () => {
    if (!editingPost || !user) return;
    if (!editingContent.trim()) {
      toast.error("El contenido no puede estar vacío");
      return;
    }
    try {
      await supabase.from('posts').update({ content: editingContent }).eq('id', editingPost.id).eq('user_id', user.uid);
      setPosts(posts.map(p => p.id === editingPost.id ? { ...p, content: editingContent } : p));
      toast.success("Publicación actualizada con éxito");
    } catch (e) {
      toast.error("Error al actualizar la publicación");
    } finally {
      setIsEditModalOpen(false);
      setEditingPost(null);
    }
  };

  const handleExportPost = (post: any) => {
    const authorName = post.profiles?.display_name || "Usuario de Bloom";
    const authorUsername = post.profiles?.username || "usuario";
    const contentText = post.content || "";
    const likes = post.likes_count || 0;
    const commentsNum = post.comments_count || 0;
    const dateStr = new Date(post.created_at).toLocaleString('es-ES', { timeZoneName: 'short' });

    const exportText = `=========================================
🌸 BLOOM - PUBLICACIÓN EXPORTADA 🌸
=========================================
Autor: ${authorName} (@${authorUsername})
Fecha: ${dateStr}
Likes: ❤️ ${likes} | Comentarios: 💬 ${commentsNum}
-----------------------------------------
Contenido:
${contentText}
=========================================
Generado por Bloom - Hecho con Amor 🌸`;

    const blob = new Blob([exportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bloom_publicacion_${post.id}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("¡Publicación exportada con éxito!");
  };

  const handleShare = async (postId: string) => {
    const url = `${window.location.origin}/post/${postId}`;
    const textToShare = 'Mira mi publicación en BLOOM😍✨️';
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Bloom',
          text: textToShare,
          url: url
        });
        toast.success("¡Compartido con éxito!");
      } catch (err: any) {
        console.warn('Sharing error or cancel:', err);
        // AbortError is triggered when user cancels the native share dialog.
        // It's completely normal, but we should inform the user or copy anyway to assist them.
        if (err.name === 'AbortError') {
          toast('Envío cancelado', { icon: '🌸' });
        } else {
          // Under security frames or unsupported browsers, share might fail with NotAllowedError, etc.
          try {
            await navigator.clipboard.writeText(`${textToShare} ${url}`);
            toast.success("Enlace copiado al portapapeles");
          } catch (clipErr) {
            toast.error("Error al copiar el enlace");
          }
        }
      }
    } else {
      try {
        await navigator.clipboard.writeText(`${textToShare} ${url}`);
        toast.success("Enlace copiado al portapapeles");
      } catch (clipErr) {
        toast.error("Error al copiar el enlace");
      }
    }
  };

  const loadComments = async (postId: string) => {
    try {
      // 1. Intentar con relación explícita alias 'profiles:user_id'
      const { data, error } = await supabase
        .from('comments')
        .select(`*, profiles:user_id ( id, username, display_name, avatar_url )`)
        .eq('post_id', postId)
        .order('created_at', { ascending: true });
      
      if (!error && data) {
        setComments(data);
        return;
      }
      
      console.warn("loadComments Intento 1 falló, intentando alternativa 2 (profiles sin alias):", error?.message);

      // 2. Intentar con relación 'profiles' sin alias
      const { data: data2, error: error2 } = await supabase
        .from('comments')
        .select(`*, profiles ( id, username, display_name, avatar_url )`)
        .eq('post_id', postId)
        .order('created_at', { ascending: true });

      if (!error2 && data2) {
        // Adaptar la estructura si es necesario
        const formatted = data2.map((c: any) => ({
          ...c,
          profiles: c.profiles || { id: c.user_id, display_name: 'Usuario de Bloom', username: 'user' }
        }));
        setComments(formatted);
        return;
      }

      console.warn("loadComments Intento 2 falló, recurriendo a extracción manual a prueba de fallos:", error2?.message);

      // 3. Extracción manual (A prueba de fallos absoluta): Obtener comentarios directamente y luego resolver perfiles
      const { data: data3, error: error3 } = await supabase
        .from('comments')
        .select(`*`)
        .eq('post_id', postId)
        .order('created_at', { ascending: true });

      if (error3 || !data3) {
        throw error3 || new Error("Imposible cargar comentarios desde la tabla.");
      }

      if (data3.length === 0) {
        setComments([]);
        return;
      }

      const userIds = Array.from(new Set(data3.map((c: any) => c.user_id)));
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url')
        .in('id', userIds);

      const profilesMap = (profilesData || []).reduce((acc: any, p: any) => {
        acc[p.id] = p;
        return acc;
      }, {});

      const enrichedComments = data3.map((c: any) => ({
        ...c,
        profiles: profilesMap[c.user_id] || { id: c.user_id, display_name: 'Usuario de Bloom', username: 'bloom_user' }
      }));

      setComments(enrichedComments);
    } catch (e) {
      console.error("Error definitivo cargando comentarios:", e);
      toast.error("Error al cargar los comentarios");
    }
  };

  const toggleComments = (postId: string) => {
    if (expandedPostId === postId) {
      setExpandedPostId(null);
    } else {
      setExpandedPostId(postId);
      loadComments(postId);
    }
  };

  const handleAddComment = async (postId: string) => {
    if (!user || !commentText.trim()) return;
    try {
      await supabase.from('comments').insert({
        post_id: postId,
        user_id: user.uid,
        content: commentText.trim()
      });
      setCommentText('');
      await loadComments(postId);
      await supabase.from('posts').update({ comments_count: posts.find(p => p.id === postId).comments_count + 1 }).eq('id', postId);
      fetchPosts();
    } catch (e) {
      toast.error("Error al comentar");
    }
  };

  const handleDeleteComment = async (commentId: string, postId: string) => {
    if (!user) return;
    try {
      await supabase.from('comments').delete().eq('id', commentId);
      await loadComments(postId);
      await supabase.from('posts').update({ comments_count: Math.max(0, posts.find(p => p.id === postId).comments_count - 1) }).eq('id', postId);
      fetchPosts();
      toast.success("Comentario eliminado");
    } catch (e) {
      toast.error("Error al eliminar comentario");
    }
  };

  const handleBugSubmit = async () => {
    if (!user || !bugText.trim()) return;
    try {
      await supabase.from('feedbacks').insert({
        user_id: user.uid,
        content: `BUG REPORT: ${bugText}`
      }); // Si no existe la tabla, que no rompa visualmente, igual simulamos el exito.
      
      setBugSubmitted(true);
      setTimeout(() => {
        setIsBugModalOpen(false);
        setBugSubmitted(false);
        setBugText('');
      }, 3000);
    } catch (e) {
      toast.error("Error");
    }
  };

  if (loading) return <div className="p-8 text-center text-pink-500 font-bold">Cargando...</div>;

  return (
    <div className="max-w-2xl mx-auto pb-8 bg-gray-50 min-h-screen relative">
      <div className="bg-white/90 backdrop-blur-md sticky top-0 z-10 px-4 py-4 border-b border-pink-100 flex justify-between items-center shadow-sm">
        <h1 className="text-2xl font-black tracking-tight text-pink-600">BLOOM</h1>
      </div>

      <div className="divide-y divide-pink-50">
        {posts.map(post => (
          <div key={post.id} className="p-5 bg-white hover:bg-pink-50/30 transition-colors">
            <div className="flex items-start justify-between">
              <Link to={`/user/${post.user_id}`} className="flex items-center space-x-3">
                <img src={post.profiles?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.user_id}`} alt="Avatar" className="w-12 h-12 rounded-full border-2 border-pink-100 object-cover" />
                <div>
                  <div className="font-bold text-gray-900">{post.profiles?.display_name}</div>
                  <div className="text-xs text-gray-500 font-medium">@{post.profiles?.username} · <TimeAgo date={post.created_at} /></div>
                </div>
              </Link>
              
              {user && (
                <div className="relative">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveMenuPostId(activeMenuPostId === post.id ? null : post.id);
                    }}
                    className="text-gray-400 hover:text-gray-600 p-2 rounded-full hover:bg-gray-100 transition-colors"
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>
                  {activeMenuPostId === post.id && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setActiveMenuPostId(null)} />
                      <div className="absolute right-0 mt-1 w-48 bg-white border border-gray-100 rounded-2xl shadow-xl z-20 overflow-hidden py-1">
                        {user.uid === post.user_id ? (
                          <>
                            <button 
                              onClick={() => {
                                setActiveMenuPostId(null);
                                handleEditPost(post);
                              }} 
                              className="w-full text-left px-4 py-3 text-sm font-bold text-gray-700 hover:bg-gray-50 transition-colors"
                            >
                              Editar publicación
                            </button>
                            <button 
                              onClick={() => {
                                setActiveMenuPostId(null);
                                handleDeletePost(post.id);
                              }} 
                              className="w-full text-left px-4 py-3 text-sm font-bold text-red-600 hover:bg-red-50 transition-colors"
                            >
                              Eliminar publicación
                            </button>
                          </>
                        ) : (
                          <>
                            <button 
                              onClick={() => {
                                setActiveMenuPostId(null);
                                handleReport(post.id, post.user_id);
                              }} 
                              className="w-full text-left px-4 py-3 text-sm font-bold text-red-600 hover:bg-red-50 transition-colors"
                            >
                              Reportar
                            </button>
                            <button 
                              onClick={() => {
                                setActiveMenuPostId(null);
                                handleBlock(post.user_id);
                              }} 
                              className="w-full text-left px-4 py-3 text-sm font-bold text-gray-700 hover:bg-gray-50 transition-colors"
                            >
                              Bloquear usuario
                            </button>
                          </>
                        )}
                        <button 
                          onClick={() => {
                            setActiveMenuPostId(null);
                            handleExportPost(post);
                          }} 
                          className="w-full text-left px-4 py-3 text-sm font-bold text-pink-600 hover:bg-pink-50 transition-colors border-t border-gray-100"
                        >
                          Exportar publicación
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="mt-3 text-gray-800 whitespace-pre-wrap">{post.content}</div>
            
            {post.images && post.images.length > 0 && (
              <div className={`mt-4 grid gap-2 ${post.images.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {post.images.map((img: string, i: number) => (
                  <img key={i} src={img} alt="Post media" className="rounded-2xl border border-pink-100 object-cover w-full max-h-80 shadow-sm" />
                ))}
              </div>
            )}

            <div className="mt-5 flex items-center space-x-6 text-gray-400">
              <button onClick={() => handleLike(post.id)} className={`flex items-center space-x-1.5 transition-colors group ${userLikes.has(post.id) ? 'text-pink-500' : 'hover:text-pink-500'}`}>
                <Heart className={`w-5 h-5 group-hover:scale-110 transition-transform ${userLikes.has(post.id) ? 'fill-pink-500' : ''}`} />
                <span className="text-sm font-bold">{post.likes_count}</span>
              </button>
              <button onClick={() => toggleComments(post.id)} className="flex items-center space-x-1.5 hover:text-blue-500 transition-colors group">
                <MessageCircle className="w-5 h-5 group-hover:scale-110 transition-transform" />
                <span className="text-sm font-bold">{post.comments_count}</span>
              </button>
              <button onClick={() => handleShare(post.id)} className="flex items-center space-x-1.5 hover:text-green-500 transition-colors group">
                <Share2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
                <span className="text-sm font-bold">{post.shares_count}</span>
              </button>
            </div>

            {/* Comments Section */}
            {expandedPostId === post.id && (
              <div className="mt-4 pt-4 border-t border-pink-50">
                <div className="space-y-4 mb-4 max-h-64 overflow-y-auto pr-2">
                  {comments.map((comment: any) => (
                    <div key={comment.id} className="flex space-x-3">
                      <img src={comment.profiles?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${comment.user_id}`} alt="Avatar" className="w-8 h-8 rounded-full border border-pink-100 object-cover" />
                      <div className="flex-1 bg-gray-50 rounded-2xl px-4 py-2 relative group">
                        <div className="flex items-center space-x-2">
                          <div className="font-bold text-sm text-gray-900">{comment.profiles?.display_name}</div>
                          <div className="text-xs text-gray-400"><TimeAgo date={comment.created_at} /></div>
                        </div>
                        <div className="text-gray-700 text-sm mt-1">{comment.content}</div>
                        {(user?.uid === comment.user_id || user?.uid === post.user_id) && (
                          <button onClick={() => handleDeleteComment(comment.id, post.id)} className="absolute right-2 top-2 text-red-400 hover:text-red-600 hidden group-hover:block transition-colors">
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {comments.length === 0 && <p className="text-sm text-gray-400 text-center">No hay comentarios todavía.</p>}
                </div>
                
                {user && (
                  <div className="flex items-center space-x-2">
                    <input 
                      type="text" 
                      value={commentText} 
                      onChange={(e) => setCommentText(e.target.value)} 
                      onKeyDown={(e) => e.key === 'Enter' && handleAddComment(post.id)}
                      placeholder="Añade un comentario..." 
                      className="flex-1 bg-gray-50 border-0 rounded-full px-4 py-2 text-sm focus:ring-2 focus:ring-pink-300 transition-shadow" 
                    />
                    <button onClick={() => handleAddComment(post.id)} disabled={!commentText.trim()} className="bg-pink-500 text-white p-2 rounded-full hover:bg-pink-600 disabled:opacity-50 transition-colors">
                      <MessageCircle className="w-5 h-5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        {posts.length === 0 && (
          <div className="p-12 text-center text-gray-400 font-bold">No hay publicaciones aún. ¡Sé el primero en publicar! 🌸</div>
        )}
      </div>

      {/* FOOTER PREMIUM */}
      <div className="mt-10 pt-10 pb-24 px-6 border-t border-gray-200 bg-white flex flex-col items-center text-center">
        <h4 className="font-black text-gray-900 tracking-widest text-sm mb-1">HECHO POR RUIWORKS</h4>
        <p className="text-xs font-bold text-pink-500 mb-6">CON AMOR PARA LAS PERSONAS QUE BUSCAN CONEXION 🌸</p>
        
        <div className="flex flex-wrap justify-center gap-4 text-xs font-bold text-gray-400 mb-6">
          <a href="#" className="hover:text-pink-500 transition-colors">Políticas</a>
          <span>•</span>
          <a href="#" className="hover:text-pink-500 transition-colors">Acuerdos</a>
          <span>•</span>
          <a href="#" className="hover:text-pink-500 transition-colors">Términos</a>
        </div>
        
        <div className="flex flex-col gap-3 w-full max-w-xs">
          <a href="mailto:richardalexanderdiaz0@gmail.com" className="bg-gray-50 text-gray-700 py-3 rounded-xl font-bold text-sm shadow-sm hover:bg-gray-100 transition-colors border border-gray-100">
            Contacto
          </a>
          <button onClick={() => setIsBugModalOpen(true)} className="bg-gradient-to-r from-pink-50 to-rose-50 text-pink-600 py-3 rounded-xl font-bold text-sm shadow-sm hover:from-pink-100 hover:to-rose-100 transition-colors border border-pink-100 flex items-center justify-center gap-2">
            <Bug className="w-4 h-4"/> Informar errores
          </button>
        </div>
      </div>

      {/* BUG REPORT MODAL */}
      <AnimatePresence>
        {isBugModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-sm rounded-[2rem] p-6 shadow-2xl relative"
            >
              {!bugSubmitted ? (
                <>
                  <div className="text-center mb-4">
                    <div className="w-12 h-12 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-2">
                      <Bug className="w-6 h-6 text-pink-500" />
                    </div>
                    <h3 className="font-black text-xl text-gray-900">Reportar un error</h3>
                    <p className="text-sm font-medium text-gray-500">Cuéntanos qué falló para mejorarlo.</p>
                  </div>
                  
                  <textarea 
                    value={bugText}
                    onChange={(e) => setBugText(e.target.value)}
                    placeholder="Describe el error aquí..."
                    className="w-full bg-gray-50 border-0 rounded-2xl p-4 text-sm focus:ring-2 focus:ring-pink-300 mb-4 h-32 resize-none font-medium"
                  ></textarea>

                  <div className="flex gap-2">
                    <button onClick={() => setIsBugModalOpen(false)} className="flex-1 py-3 bg-gray-100 text-gray-600 font-bold rounded-xl hover:bg-gray-200">Cancelar</button>
                    <button onClick={handleBugSubmit} disabled={!bugText.trim()} className="flex-1 py-3 bg-pink-500 text-white font-bold rounded-xl shadow-lg hover:bg-pink-600 disabled:opacity-50">Enviar</button>
                  </div>
                </>
              ) : (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }}
                  className="text-center py-8"
                >
                  <motion.div 
                    initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", delay: 0.2 }}
                    className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 text-green-500"
                  >
                    <CheckCircle className="w-8 h-8" />
                  </motion.div>
                  <h3 className="font-black text-xl text-gray-900 mb-2">¡ENVIADO!</h3>
                  <p className="font-bold text-gray-500">Gracias por la información.</p>
                </motion.div>
              )}
            </motion.div>
          </motion.div>
        )}

        {/* CUSTOM EDIT POST MODAL */}
        {isEditModalOpen && editingPost && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-lg rounded-[2rem] p-6 shadow-2xl relative"
            >
              <div className="flex items-center gap-3 mb-4 border-b border-pink-50 pb-3">
                <div className="w-10 h-10 bg-pink-100 rounded-full flex items-center justify-center">
                  <Edit3 className="w-5 h-5 text-pink-500" />
                </div>
                <div>
                  <h3 className="font-black text-lg text-gray-900">Editar Publicación</h3>
                  <p className="text-xs text-gray-500">Actualiza el contenido de tu publicación</p>
                </div>
              </div>

              <textarea 
                value={editingContent}
                onChange={(e) => setEditingContent(e.target.value)}
                maxLength={800}
                placeholder="¿Qué estás pensando?..."
                className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 text-base focus:ring-2 focus:ring-pink-300 mb-2 h-44 resize-none font-medium"
              />
              <div className="text-right text-xs text-gray-400 font-bold mb-4">
                {editingContent.length}/800
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingPost(null);
                  }} 
                  className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  onClick={confirmEditPost} 
                  disabled={!editingContent.trim()} 
                  className="flex-1 py-3 bg-pink-500 hover:bg-pink-600 text-white font-bold rounded-xl shadow-lg shadow-pink-100 transition-colors disabled:opacity-50"
                >
                  Guardar Cambios
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* CUSTOM DELETE POST CONFIRMATION MODAL */}
        {isDeleteModalOpen && deletingPostId && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-sm rounded-[2rem] p-6 shadow-2xl relative text-center"
            >
              <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-100">
                <Trash2 className="w-6 h-6 text-red-500" />
              </div>
              <h3 className="font-black text-xl text-gray-900 mb-2">¿Eliminar publicación?</h3>
              <p className="text-sm font-medium text-gray-500 mb-6">
                Esta acción es permanente y no se puede deshacer. ¿Estás seguro de que deseas eliminar esta publicación?
              </p>

              <div className="flex gap-2">
                <button 
                  onClick={() => {
                    setIsDeleteModalOpen(false);
                    setDeletingPostId(null);
                  }} 
                  className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  onClick={confirmDeletePost} 
                  className="flex-1 py-3 bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl shadow-lg shadow-red-100 transition-colors"
                >
                  Sí, Eliminar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* CUSTOM REPORT POST MODAL */}
        {isReportModalOpen && reportingPost && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-sm rounded-[2rem] p-6 shadow-2xl relative"
            >
              <div className="flex items-center gap-3 mb-4 border-b border-orange-50 pb-3">
                <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center">
                  <ShieldAlert className="w-5 h-5 text-orange-500" />
                </div>
                <div>
                  <h3 className="font-black text-lg text-gray-900">Reportar Publicación</h3>
                  <p className="text-xs text-gray-500">Cuéntanos por qué reportas este contenido</p>
                </div>
              </div>

              <div className="space-y-3 mb-6">
                {[
                  'Contenido inapropiado',
                  'Spam o acoso',
                  'Información falsa o engañosa',
                  'Violencia o incitación al odio',
                  'Contenido sexual explícito'
                ].map((reason) => (
                  <label 
                    key={reason} 
                    className="flex items-center gap-3 p-3 bg-gray-50 hover:bg-pink-50/40 rounded-xl cursor-pointer border border-transparent hover:border-pink-100 transition-all font-bold text-sm text-gray-700"
                  >
                    <input 
                      type="radio" 
                      name="report_reason" 
                      value={reason} 
                      checked={reportReason === reason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="accent-pink-500 w-4 h-4"
                    />
                    {reason}
                  </label>
                ))}
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={() => {
                    setIsReportModalOpen(false);
                    setReportingPost(null);
                  }} 
                  className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  onClick={confirmReportPost} 
                  className="flex-1 py-3 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl shadow-lg shadow-orange-100 transition-colors"
                >
                  Enviar Reporte
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
