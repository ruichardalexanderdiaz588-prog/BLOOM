import React, { useState, useEffect } from 'react';
import { supabase, uploadMedia } from '../lib/supabase';
import { useStore } from '../store';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import { Camera, MapPin, Sparkles, Calendar, ChevronRight, ChevronLeft, X, User, HeartHandshake, AlertCircle } from 'lucide-react';

const gendersList = [
  { name: "Hombre", icon: "👨" },
  { name: "Mujer", icon: "👩" },
  { name: "Intersexual", icon: "⚧️" },
  { name: "Prefiero no decirlo", icon: "👤" }
];

const orientationsList = [
  { name: "Heterosexual", icon: "👫" },
  { name: "Gay", icon: "👨‍❤️‍👨" },
  { name: "Lesbiana", icon: "👩‍❤️‍👩" },
  { name: "Bisexual", icon: "💖💜💙" },
  { name: "Pansexual", icon: "💖💛💙" },
  { name: "Asexual", icon: "🖤🤍💜" },
  { name: "Demisexual", icon: "🤍💜🖤" },
  { name: "Hombre trans", icon: "⚧️👨" },
  { name: "Mujer trans", icon: "⚧️👩" },
  { name: "No binario", icon: "💛🤍💜🖤" },
  { name: "Polisexual", icon: "💖💚💙" },
  { name: "Aún no lo sé", icon: "❓" },
  { name: "Lo estoy pensando", icon: "🤔" },
  { name: "Prefiero no decirlo", icon: "👤" }
];

const lookingForOptions = [
  "Cruising", "Citas", "Relación seria", "Aún no lo sé", 
  "Amistad", "Pasar el rato", "Relación seria, pero no me cierro"
];
const trendingTags = [
  "#comedia", "#lgbt", "#gaming", "#tv", "#memes", "#gastronomia", "#arte", "#musica", "#viajes", "#deportes", 
  "#astrologia", "#lectura", "#cine", "#fotografia", "#moda", "#tecnologia", "#programacion", "#anime", "#manga", 
  "#kpop", "#rock", "#pop", "#indie", "#rap", "#electronica", "#baile", "#teatro", "#escritura", "#pintura", 
  "#dibujo", "#diseño", "#arquitectura", "#historia", "#filosofia", "#psicologia", "#ciencia", "#naturaleza", 
  "#animales", "#mascotas", "#perros", "#gatos", "#plantas", "#jardineria", "#cocina", "#reposteria", "#cafe", 
  "#te", "#vino", "#cerveza", "#cocteleria", "#fitness", "#gym", "#yoga", "#pilates", "#running", "#ciclismo", 
  "#natacion", "#senderismo", "#camping", "#escalada", "#surf", "#skate", "#snowboard", "#esqui", "#artesmarciales", 
  "#boxeo", "#meditacion", "#mindfulness", "#espiritualidad", "#tarot", "#magia", "#videojuegos", "#juegosdemesa", 
  "#rol", "#dnd", "#ajedrez", "#rompecabezas", "#coleccionismo", "#comics", "#superheroes", "#scifi", "#fantasia", 
  "#terror", "#misterio", "#truecrime", "#documentales", "#podcast", "#youtube", "#twitch", "#tiktok", "#instagram", 
  "#twitter", "#reddit", "#shitpost", "#humornegro", "#sarcasmo", "#ironia", "#politica", "#activismo", 
  "#feminismo", "#ecologismo", "#veganismo", "#voluntariado", "#idiomas", "#viajar", "#mochilero", "#cultura", 
  "#fotografiaanalogica", "#vintage", "#retro", "#tatuajes", "#piercings", "#skincare", "#maquillaje"
];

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

export default function Onboarding({ onComplete }: { onComplete: () => void }) {
  const { user } = useStore();
  const [step, setStep] = useState(1);
  const [maxStepReached, setMaxStepReached] = useState(1);
  const [loading, setLoading] = useState(false);
  const [showTooltip, setShowTooltip] = useState(true);
  
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user?.photoURL || null);
  const [isOrientationModalOpen, setIsOrientationModalOpen] = useState(false);

  const defaultForm = {
    firstName: '',
    lastName: '',
    birthdate: '',
    gender: '',
    sexualOrientation: '',
    lookingFor: '',
    trendingTopics: [] as string[],
    showAge: true,
    showOrientation: true,
    showGender: true
  };

  const [form, setForm] = useState(() => {
    const saved = localStorage.getItem('bloom_onboarding');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { return defaultForm; }
    }
    return defaultForm;
  });

  useEffect(() => {
    localStorage.setItem('bloom_onboarding', JSON.stringify(form));
  }, [form]);

  useEffect(() => {
    if (step > 1 && showTooltip) {
      const timer = setTimeout(() => setShowTooltip(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [step, showTooltip]);

  const handleNext = () => {
    if (step === 1) {
      if (!form.firstName || !form.lastName) return toast.error('Ingresa tu nombre y apellido');
    }
    if (step === 2) {
      if (!form.birthdate) return toast.error('Selecciona tu fecha de nacimiento');
      const age = calculateAge(form.birthdate);
      if (age < 18) return toast.error('Debes ser mayor de 18 años');
      if (!form.gender) return toast.error('Selecciona tu género');
      if (!form.sexualOrientation) return toast.error('Selecciona tu orientación sexual');
    }
    if (step === 3) {
      if (!form.lookingFor) return toast.error('Selecciona qué buscas');
    }
    const nextStep = step + 1;
    setStep(nextStep);
    if (nextStep > maxStepReached) setMaxStepReached(nextStep);
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
      setShowTooltip(true);
    }
  };

  const handleForward = () => {
    if (step < maxStepReached) {
      setStep(step + 1);
    }
  };

  const toggleTopic = (topic: string) => {
    setForm((prev: any) => ({
      ...prev,
      trendingTopics: prev.trendingTopics.includes(topic)
        ? prev.trendingTopics.filter((t: string) => t !== topic)
        : [...prev.trendingTopics, topic]
    }));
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

  const handleFinish = async () => {
    if (!user) return;
    setLoading(true);

    try {
      let avatarUrl = null;
      if (avatarFile) {
        avatarUrl = await uploadMedia(avatarFile, `avatars/${user.uid}-${Date.now()}`);
      }

      const age = calculateAge(form.birthdate);
      const zodiac = getZodiacSign(form.birthdate);
      const zodiacHashtag = zodiac ? `ZODIAC:${zodiac.icon} ${zodiac.sign}` : null;
      const dobHashtag = `DOB:${form.birthdate}`;
      
      const updateData: any = {
        first_name: form.firstName,
        last_name: form.lastName,
        display_name: `${form.firstName} ${form.lastName}`,
        age,
        gender: form.gender,
        sexual_orientation: form.sexualOrientation,
        looking_for: form.lookingFor,
        trending_topics: form.trendingTopics,
        show_age: form.showAge,
        show_orientation: form.showOrientation,
        show_gender: form.showGender,
        onboarding_completed: true,
      };

      if (avatarUrl) updateData.avatar_url = avatarUrl;
      
      const { data: profile } = await supabase.from('profiles').select('hashtags').eq('id', user.uid).maybeSingle();
      let currentHashtags = profile?.hashtags || [];
      if (zodiacHashtag) currentHashtags.push(zodiacHashtag);
      currentHashtags.push(dobHashtag);
      updateData.hashtags = currentHashtags;

      const { error } = await supabase.from('profiles').upsert({ id: user.uid, ...updateData }).eq('id', user.uid);
      if (error) throw error;

      localStorage.removeItem('bloom_onboarding');
      toast.success('¡Perfil configurado con éxito!');
      onComplete();
    } catch (error: any) {
      toast.error('Error al guardar tu perfil: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-white z-50 flex flex-col sm:justify-center overflow-y-auto">
      <div className="flex-1 w-full max-w-lg mx-auto flex flex-col p-6 sm:py-12 relative min-h-screen">
        
        {/* Encabezado con Logo y Navegación */}
        <div className="flex items-center justify-between mb-6 pt-4 sticky top-0 z-20 bg-white pb-2">
          <div className="flex items-center gap-2 relative">
            <button 
              onClick={handleBack}
              disabled={step === 1}
              className={`p-2 rounded-full border-2 transition-all ${step === 1 ? 'opacity-0 pointer-events-none' : 'opacity-100 hover:bg-gray-50 border-gray-200 text-gray-700'}`}
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            
            {/* Tooltip Premium */}
            <AnimatePresence>
              {step > 1 && showTooltip && (
                <motion.div 
                  initial={{ opacity: 0, x: -10, scale: 0.9 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="absolute left-12 top-0 bg-gray-900 text-white text-xs font-bold py-2 px-4 rounded-xl shadow-xl whitespace-nowrap z-30 flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-pink-400" />
                  ¿Cometiste un error en un paso anterior? <br/> ¡Tienes tiempo para cambiarlo!
                  <div className="absolute left-0 top-1/2 -translate-x-1 -translate-y-1/2 w-3 h-3 bg-gray-900 rotate-45"></div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-pink-500" />
            <h1 className="text-xl font-black tracking-tight bg-gradient-to-r from-pink-500 to-rose-500 bg-clip-text text-transparent">BLOOM</h1>
          </div>

          <div>
            <button 
              onClick={handleForward}
              className={`p-2 rounded-full border-2 transition-all ${step < maxStepReached ? 'opacity-100 hover:bg-gray-50 border-gray-200 text-gray-700' : 'opacity-0 pointer-events-none'}`}
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-gray-100 h-2 rounded-full mb-8 overflow-hidden">
          <motion.div 
            className="h-full bg-gradient-to-r from-pink-500 to-rose-500"
            initial={{ width: 0 }}
            animate={{ width: `${(step / 4) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex-1 flex flex-col">
              <h2 className="text-3xl font-black text-gray-900 mb-2">Creemos tu perfil</h2>
              <p className="text-gray-500 mb-8">¿Cómo te llamas? Esto será visible en tu perfil.</p>
              
              <div className="flex justify-center mb-8">
                <label className="relative cursor-pointer group">
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                  <div className="w-32 h-32 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden border-4 border-white shadow-lg group-hover:border-pink-100 transition-colors">
                    {avatarPreview ? (
                      <img src={avatarPreview} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" onError={() => setAvatarPreview(`https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.uid}`)} />
                    ) : (
                      <User className="w-12 h-12 text-gray-400" />
                    )}
                  </div>
                  <div className="absolute bottom-0 right-0 bg-pink-500 p-2 rounded-full text-white shadow-lg border-2 border-white group-hover:scale-110 transition-transform">
                    <Camera className="w-5 h-5" />
                  </div>
                </label>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Nombre</label>
                  <input type="text" value={form.firstName} onChange={e => setForm({...form, firstName: e.target.value})} className="w-full bg-gray-50 border-0 rounded-2xl px-5 py-4 focus:ring-2 focus:ring-pink-500 focus:bg-white transition-all text-gray-900 font-medium" placeholder="Tu nombre" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Apellido</label>
                  <input type="text" value={form.lastName} onChange={e => setForm({...form, lastName: e.target.value})} className="w-full bg-gray-50 border-0 rounded-2xl px-5 py-4 focus:ring-2 focus:ring-pink-500 focus:bg-white transition-all text-gray-900 font-medium" placeholder="Tu apellido" />
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex-1 flex flex-col">
              <h2 className="text-3xl font-black text-gray-900 mb-8">Cuéntanos sobre ti</h2>
              
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Fecha de nacimiento</label>
                  <div className="relative">
                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input type="date" value={form.birthdate} onChange={e => setForm({...form, birthdate: e.target.value})} className="w-full bg-gray-50 border-0 rounded-2xl pl-12 pr-5 py-4 focus:ring-2 focus:ring-pink-500 focus:bg-white transition-all text-gray-900 font-medium font-sans" />
                  </div>
                  {form.birthdate && (
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-sm font-bold text-gray-500">Edad: {calculateAge(form.birthdate)}</span>
                      {getZodiacSign(form.birthdate) && (
                        <span className="text-sm font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                          {getZodiacSign(form.birthdate)?.icon} {getZodiacSign(form.birthdate)?.sign}
                        </span>
                      )}
                    </div>
                  )}
                  <label className="flex items-center mt-3 cursor-pointer select-none">
                    <div className="relative">
                      <input type="checkbox" checked={form.showAge} onChange={(e) => setForm({...form, showAge: e.target.checked})} className="sr-only" />
                      <div className={`block w-10 h-6 rounded-full transition-colors ${form.showAge ? 'bg-pink-500' : 'bg-gray-300'}`}></div>
                      <div className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${form.showAge ? 'transform translate-x-4' : ''}`}></div>
                    </div>
                    <span className="ml-3 text-sm font-bold text-gray-600">Mostrar edad en perfil</span>
                  </label>
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Identidad de Género</label>
                  <div className="grid grid-cols-2 gap-3">
                    {gendersList.map(g => (
                      <button key={g.name} onClick={() => setForm({...form, gender: g.name})} className={`flex items-center gap-2 p-4 rounded-2xl border-2 transition-all font-bold ${form.gender === g.name ? 'border-pink-500 bg-pink-50 text-pink-700' : 'border-transparent bg-gray-50 text-gray-600 hover:bg-gray-100'}`}>
                        <span>{g.icon}</span> <span>{g.name}</span>
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center mt-3 cursor-pointer select-none">
                    <div className="relative">
                      <input type="checkbox" checked={form.showGender} onChange={(e) => setForm({...form, showGender: e.target.checked})} className="sr-only" />
                      <div className={`block w-10 h-6 rounded-full transition-colors ${form.showGender ? 'bg-pink-500' : 'bg-gray-300'}`}></div>
                      <div className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${form.showGender ? 'transform translate-x-4' : ''}`}></div>
                    </div>
                    <span className="ml-3 text-sm font-bold text-gray-600">Mostrar género en perfil</span>
                  </label>
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Orientación Sexual</label>
                  <button onClick={() => setIsOrientationModalOpen(true)} className="w-full flex items-center justify-between bg-gray-50 border-2 border-transparent rounded-2xl px-5 py-4 hover:bg-gray-100 transition-colors text-left">
                    <span className="font-bold text-gray-900">
                      {form.sexualOrientation ? (
                        <span className="flex items-center gap-2">
                           {orientationsList.find(o => o.name === form.sexualOrientation)?.icon}
                           {form.sexualOrientation}
                        </span>
                      ) : "Seleccionar orientación..."}
                    </span>
                    <ChevronRight className="w-5 h-5 text-gray-400" />
                  </button>
                  <label className="flex items-center mt-3 cursor-pointer select-none">
                    <div className="relative">
                      <input type="checkbox" checked={form.showOrientation} onChange={(e) => setForm({...form, showOrientation: e.target.checked})} className="sr-only" />
                      <div className={`block w-10 h-6 rounded-full transition-colors ${form.showOrientation ? 'bg-pink-500' : 'bg-gray-300'}`}></div>
                      <div className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${form.showOrientation ? 'transform translate-x-4' : ''}`}></div>
                    </div>
                    <span className="ml-3 text-sm font-bold text-gray-600">Mostrar orientación en perfil</span>
                  </label>
                </div>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex-1 flex flex-col">
              <h2 className="text-3xl font-black text-gray-900 mb-2">¿Qué estás buscando?</h2>
              <p className="text-gray-500 mb-8">Sé sincer@, esto nos ayuda a mostrarte a las personas correctas.</p>
              
              <div className="grid grid-cols-1 gap-3">
                {lookingForOptions.map(opt => (
                  <button key={opt} onClick={() => setForm({...form, lookingFor: opt})} className={`p-4 rounded-2xl border-2 transition-all font-bold text-left ${form.lookingFor === opt ? 'border-pink-500 bg-pink-50 text-pink-700' : 'border-transparent bg-gray-50 text-gray-600 hover:bg-gray-100'}`}>
                    {opt}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div key="step4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex-1 flex flex-col">
              <h2 className="text-3xl font-black text-gray-900 mb-2">Tus intereses</h2>
              <p className="text-gray-500 mb-8">Selecciona algunos temas que te gusten para encontrar personas afines.</p>
              
              <div className="flex flex-wrap gap-2">
                {trendingTags.map(tag => {
                  const isSelected = form.trendingTopics.includes(tag);
                  return (
                    <button key={tag} onClick={() => toggleTopic(tag)} className={`px-4 py-2 rounded-full font-bold transition-all ${isSelected ? 'bg-pink-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                      {tag}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-8 pt-4 pb-8 sm:pb-0 bg-white sticky bottom-0 z-10">
          <button onClick={step === 4 ? handleFinish : handleNext} disabled={loading} className="w-full bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold py-4 rounded-2xl shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all disabled:opacity-50 flex items-center justify-center">
            {loading ? 'Guardando...' : step === 4 ? 'Finalizar y Entrar' : 'Continuar'}
          </button>
        </div>
      </div>

      {/* Full Screen Modal para Orientación Sexual */}
      <AnimatePresence>
        {isOrientationModalOpen && (
          <motion.div 
            initial={{ opacity: 0, y: "100%" }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-0 bg-white z-[60] flex flex-col"
          >
            <div className="p-4 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white/80 backdrop-blur-md z-10">
              <h3 className="text-xl font-black text-gray-900">Orientación Sexual</h3>
              <button onClick={() => setIsOrientationModalOpen(false)} className="p-2 bg-gray-100 rounded-full hover:bg-gray-200 transition-colors">
                <X className="w-6 h-6 text-gray-600" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2 pb-24">
              {orientationsList.map(o => (
                <button 
                  key={o.name} 
                  onClick={() => {
                    setForm({...form, sexualOrientation: o.name});
                    setIsOrientationModalOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 p-4 rounded-2xl border-2 transition-all font-bold text-left ${form.sexualOrientation === o.name ? 'border-pink-500 bg-pink-50 text-pink-700' : 'border-transparent bg-gray-50 text-gray-700 hover:bg-gray-100'}`}
                >
                  <span className="text-2xl">{o.icon}</span>
                  <span className="text-lg">{o.name}</span>
                  {form.sexualOrientation === o.name && <HeartHandshake className="w-5 h-5 ml-auto text-pink-500" />}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
