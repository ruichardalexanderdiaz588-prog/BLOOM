import React, { useState, useEffect, useRef } from 'react';
import { supabase, uploadMedia } from '../lib/supabase';
import { auth, signOut } from '../lib/firebase';
import { useStore } from '../store';
import { Settings, LogOut, Wrench, Shield, Ban, Lock, FileText, Info, Camera, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

const calculateAge = (dateString: string) => {
  const today = new Date();
  const birthDate = new Date(dateString);
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
};

const getZodiacSign = (dateString: string) => {
  if (!dateString) return null;
  const date = new Date(dateString);
  const day = date.getDate();
  const month = date.getMonth() + 1;

  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return { sign: "Acuario", icon: "♒" };
  if ((month === 2 && day >= 19) || (month === 3 && day <= 20)) return { sign: "Piscis", icon: "♓" };
  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return { sign: "Aries", icon: "♈" };
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return { sign: "Tauro", icon: "♉" };
  if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) return { sign: "Géminis", icon: "♊" };
  if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) return { sign: "Cáncer", icon: "♋" };
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return { sign: "Leo", icon: "♌" };
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return { sign: "Virgo", icon: "♍" };
  if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) return { sign: "Libra", icon: "♎" };
  if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) return { sign: "Escorpio", icon: "♏" };
  if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) return { sign: "Sagitario", icon: "♐" };
  if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return { sign: "Capricornio", icon: "♑" };
  return null;
};

export default function Profile() {
  const { user } = useStore();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [profile, setProfile] = useState<any>(null);
  const [postsCount, setPostsCount] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<any>({});
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      loadProfile();
    }
  }, [user]);

  const loadProfile = async () => {
    const { data } = await supabase.from('profiles').select('*').eq('id', user?.uid).single();
    if (data) {
      setProfile(data);
      const editableData = { ...data };
      
      let dob = '';
      if (editableData.hashtags) {
        const dobHashtag = editableData.hashtags.find((h: string) => h.startsWith('DOB:'));
        if (dobHashtag) dob = dobHashtag.split(':')[1];
        editableData.hashtags = editableData.hashtags.filter((h: string) => !h.startsWith('ZODIAC:') && !h.startsWith('DOB:'));
      }
      editableData.birthdate = dob;
      
      setEditForm(editableData);
      setAvatarPreview(data.avatar_url);
      i18n.changeLanguage(data.language || 'es');
    }
    const { count } = await supabase.from('posts').select('id', { count: 'exact' }).eq('user_id', user?.uid);
    setPostsCount(count || 0);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setAvatarFile(file);
      
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    try {
      let hashtags = editForm.hashtags || [];
      if (typeof hashtags === 'string') {
        hashtags = hashtags.split(' ').filter((h: string) => h.startsWith('#')).map((h: string) => h.replace('#', ''));
      }
      
      let avatarUrl = editForm.avatar_url;
      if (avatarFile && user) {
        toast.loading("Subiendo imagen...", { id: 'upload' });
        const url = await uploadMedia(avatarFile, `avatars/${user.uid}-${Date.now()}`);
        if (url) avatarUrl = url;
        toast.dismiss('upload');
      }

      const updateData = { ...editForm, hashtags, avatar_url: avatarUrl };
      
      if (updateData.birthdate) {
        updateData.age = calculateAge(updateData.birthdate);
        const zodiac = getZodiacSign(updateData.birthdate);
        if (zodiac) updateData.hashtags.push(`ZODIAC:${zodiac.icon} ${zodiac.sign}`);
        updateData.hashtags.push(`DOB:${updateData.birthdate}`);
      }
      
      delete updateData.id;
      delete updateData.created_at;
      delete updateData.birthdate;

      await supabase.from('profiles').update(updateData).eq('id', user?.uid);
      setProfile({ ...profile, ...updateData });
      setIsEditing(false);
      i18n.changeLanguage(updateData.language || 'es');
      toast.success("Perfil actualizado");
    } catch (e) {
      toast.error("Error al actualizar");
      toast.dismiss('upload');
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  if (!profile) return <div className="p-8 text-center text-pink-500">Cargando...</div>;

  if (isEditing) {
    return (
      <div className="max-w-2xl mx-auto bg-white min-h-screen p-4">
        <h2 className="text-2xl font-black text-gray-900 mb-6">{t('edit_profile')}</h2>
        
        <div className="flex justify-center mb-8">
          <label className="relative cursor-pointer group">
            <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
            <div className="w-32 h-32 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden border-4 border-white shadow-lg group-hover:border-pink-100 transition-colors">
              {avatarPreview ? (
                <img src={avatarPreview} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-12 h-12 text-gray-400">...</div>
              )}
            </div>
            <div className="absolute bottom-0 right-0 bg-pink-500 p-2 rounded-full text-white shadow-lg border-2 border-white group-hover:scale-110 transition-transform">
              <Camera className="w-5 h-5" />
            </div>
          </label>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Nombre para mostrar</label>
              <input type="text" value={editForm.display_name} onChange={e => setEditForm({...editForm, display_name: e.target.value})} className="w-full border-gray-300 rounded-xl p-2 bg-gray-50" />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Nombre de usuario</label>
              <input type="text" value={editForm.username} onChange={e => setEditForm({...editForm, username: e.target.value})} className="w-full border-gray-300 rounded-xl p-2 bg-gray-50" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">Biografía</label>
            <textarea value={editForm.bio || ''} onChange={e => setEditForm({...editForm, bio: e.target.value})} className="w-full border-gray-300 rounded-xl p-2 bg-gray-50 h-24" />
          </div>
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-pink-500" />
              Ubicación (Ciudad/País)
            </label>
            <input 
              type="text" 
              value={editForm.country || ''} 
              onChange={e => setEditForm({...editForm, country: e.target.value})} 
              placeholder="Ej: Santo Domingo, DO 🇩🇴" 
              className="w-full border-gray-300 rounded-xl p-2 bg-gray-50" 
            />
            <p className="text-[10px] text-gray-400 font-bold mt-1">Escribe tu ciudad o país para que otros puedan encontrarte en el mapa con estilo premium.</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Fecha de nacimiento</label>
              <input type="date" value={editForm.birthdate || ''} onChange={e => setEditForm({...editForm, birthdate: e.target.value})} className="w-full border-gray-300 rounded-xl p-2 bg-gray-50" />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Orientación Sexual</label>
              <select value={editForm.sexual_orientation || ''} onChange={e => setEditForm({...editForm, sexual_orientation: e.target.value})} className="w-full border-gray-300 rounded-xl p-2 bg-gray-50">
                <option value="">Selecciona...</option>
                <option value="Heterosexual">Heterosexual</option>
                <option value="Gay">Gay</option>
                <option value="Lesbiana">Lesbiana</option>
                <option value="Bisexual">Bisexual</option>
                <option value="Pansexual">Pansexual</option>
                <option value="Asexual">Asexual</option>
                <option value="Otro">Otro</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">Estado Emocional</label>
            <select value={editForm.emotional_state || ''} onChange={e => setEditForm({...editForm, emotional_state: e.target.value})} className="w-full border-gray-300 rounded-xl p-2 bg-gray-50">
              <option value="">Selecciona...</option>
              <option value="Soltero">Soltero/a</option>
              <option value="Casado">Casado/a</option>
              <option value="Recién casado">Recién casado/a</option>
              <option value="Divorciado">Divorciado/a</option>
              <option value="Viudo">Viudo/a</option>
              <option value="Es complicado">Es complicado</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">Hashtags (Gustos separados por espacio, ej: #musica #arte)</label>
            <input type="text" value={Array.isArray(editForm.hashtags) ? editForm.hashtags.map((h:string)=>`#${h}`).join(' ') : editForm.hashtags || ''} onChange={e => setEditForm({...editForm, hashtags: e.target.value})} className="w-full border-gray-300 rounded-xl p-2 bg-gray-50" />
          </div>
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">{t('language')}</label>
            <select value={editForm.language || 'es'} onChange={e => setEditForm({...editForm, language: e.target.value})} className="w-full border-gray-300 rounded-xl p-2 bg-gray-50">
              <option value="es">Español</option>
              <option value="en">English</option>
              <option value="ru">Русский</option>
              <option value="de">Deutsch</option>
            </select>
          </div>
          <div className="flex space-x-3 pt-4">
            <button onClick={() => setIsEditing(false)} className="flex-1 py-3 font-bold text-gray-600 bg-gray-100 rounded-xl">Cancelar</button>
            <button onClick={handleSave} className="flex-1 py-3 font-bold text-white bg-pink-600 rounded-xl">Guardar</button>
          </div>
        </div>
      </div>
    );
  }

  const zodiacTag = profile.hashtags?.find((h: string) => h.startsWith('ZODIAC:'));
  const zodiac = zodiacTag ? zodiacTag.replace('ZODIAC:', '') : null;
  const filteredHashtags = profile.hashtags?.filter((h: string) => !h.startsWith('ZODIAC:') && !h.startsWith('DOB:')) || [];

  return (
    <div className="max-w-2xl mx-auto bg-gray-50 min-h-screen">
      <div className="h-32 bg-pink-300 bg-cover bg-center" style={{ backgroundImage: `url(${profile.banner_url || ''})` }}></div>
      <div className="px-4 pb-4 -mt-12">
        <div className="flex justify-between items-end">
          <img src={profile.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile.id}`} alt="Avatar" className="w-24 h-24 rounded-full border-4 border-white bg-white shadow-sm" referrerPolicy="no-referrer" />
          <div className="flex gap-2">
            {user?.email === 'richardalexanderdiaz0@gmail.com' && (
              <button onClick={() => navigate('/admin')} className="px-4 py-1.5 border-2 border-pink-500 rounded-full font-bold text-sm bg-pink-50 text-pink-600 hover:bg-pink-100 transition-colors shadow-sm">
                Admin Panel
              </button>
            )}
            <button onClick={() => setIsEditing(true)} className="px-4 py-1.5 border border-gray-300 rounded-full font-bold text-sm bg-white hover:bg-gray-50 transition-colors">
              {t('edit_profile')}
            </button>
          </div>
        </div>
        <div className="mt-3">
          <h1 className="text-2xl font-black text-gray-900">{profile.display_name}</h1>
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-gray-500 font-medium">@{profile.username}</p>
            <span className="text-gray-300">•</span>
            <div className="flex items-center gap-1 text-xs text-gray-500 font-bold bg-stone-100 px-2.5 py-1 rounded-full border border-stone-200/40">
              <MapPin className="w-3 h-3 text-pink-500" />
              <span>{profile.country || 'Planeta Tierra 🌍'}</span>
            </div>
          </div>
          <p className="mt-3 text-gray-800">{profile.bio}</p>
          
          <div className="flex flex-wrap gap-2 mt-4">
            {profile.show_age !== false && profile.age && <span className="text-xs bg-pink-50 text-pink-700 px-3 py-1.5 rounded-xl font-bold border border-pink-100">{profile.age} años</span>}
            {zodiac && <span className="text-xs bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-xl font-bold border border-indigo-100">{zodiac}</span>}
            {profile.show_gender !== false && profile.gender && <span className="text-xs bg-blue-50 text-blue-700 px-3 py-1.5 rounded-xl font-bold border border-blue-100">{profile.gender}</span>}
            {profile.show_orientation !== false && profile.sexual_orientation && <span className="text-xs bg-purple-50 text-purple-700 px-3 py-1.5 rounded-xl font-bold border border-purple-100">{profile.sexual_orientation}</span>}
          </div>

          {filteredHashtags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold text-pink-500">
              {filteredHashtags.map((tag: string) => <span key={tag}>#{tag}</span>)}
            </div>
          )}

          <div className="flex items-center space-x-4 mt-5 text-sm text-gray-600 pt-4 border-t border-gray-100">
             <span><strong className="text-gray-900">{postsCount}</strong> Publicaciones</span>
          </div>
        </div>
      </div>

      <div className="mt-6 bg-white rounded-t-[2.5rem] shadow-[0_-10px_30px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-50 bg-gray-50/50">
          <h3 className="font-black text-gray-900 flex items-center gap-2">
            <Shield className="w-5 h-5 text-pink-500" />
            Configuración y Privacidad
          </h3>
        </div>
        
        <button onClick={() => setIsEditing(true)} className="w-full px-6 py-4 text-left hover:bg-gray-50 border-b border-gray-50 flex items-center gap-3 transition-colors">
          <div className="flex-1">
            <span className="block font-bold text-gray-900">Perfil</span>
            <span className="block text-xs text-gray-500">Edita tu información pública</span>
          </div>
        </button>
        
        <button onClick={() => toast("Los usuarios bloqueados no pueden ver tu perfil ni interactuar contigo.", { icon: '🛡️'})} className="w-full px-6 py-4 text-left hover:bg-gray-50 border-b border-gray-50 flex items-center gap-3 transition-colors">
          <div className="flex-1">
            <span className="block font-bold text-gray-900">Usuarios Bloqueados</span>
            <span className="block text-xs text-gray-500">Gestiona a quién has bloqueado</span>
          </div>
          <Ban className="w-4 h-4 text-red-400" />
        </button>

        <button onClick={() => toast("Tu cuenta está protegida.", { icon: '🔒'})} className="w-full px-6 py-4 text-left hover:bg-gray-50 border-b border-gray-50 flex items-center gap-3 transition-colors">
          <div className="flex-1">
            <span className="block font-bold text-gray-900">Información de la cuenta</span>
            <span className="block text-xs text-gray-500">Email, contraseña y seguridad</span>
          </div>
          <Lock className="w-4 h-4 text-purple-400" />
        </button>

        <button onClick={() => toast("Políticas actualizadas el mes pasado.", { icon: '📄'})} className="w-full px-6 py-4 text-left hover:bg-gray-50 border-b border-gray-50 flex items-center gap-3 transition-colors">
          <div className="flex-1">
            <span className="block font-bold text-gray-900">Políticas y Términos</span>
            <span className="block text-xs text-gray-500">Lee nuestras normas de comunidad</span>
          </div>
          <FileText className="w-4 h-4 text-orange-400" />
        </button>

        <div className="px-6 py-4 flex items-center justify-between text-xs font-bold text-gray-400 bg-gray-50">
          <span className="flex items-center gap-1"><Info className="w-4 h-4"/> Versión de Bloom</span>
          <span>v1.0.0 (Premium)</span>
        </div>

        <div className="px-6 pb-8 pt-4">
          <button onClick={handleLogout} className="w-full bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-200 py-4 rounded-2xl text-center font-bold flex items-center justify-center transition-all">
            <LogOut className="w-5 h-5 mr-2" /> Cerrar Sesión
          </button>
        </div>
      </div>
    </div>
  );
}
