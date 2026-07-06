import { useState } from 'react';
import { auth, googleProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword } from '../lib/firebase';
import { supabase } from '../lib/supabase';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'motion/react';

export default function AuthPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTerms, setShowTerms] = useState(false);

  const syncProfileToSupabase = async (user: any, usernameVal?: string) => {
    try {
      const { data } = await supabase.from('profiles').select('id, onboarding_completed').eq('id', user.uid).maybeSingle();
      
      if (!data) {
        let proposedUsername = usernameVal || user.email?.split('@')[0] || `user_${user.uid.substring(0,6)}`;
        
        // Ensure username is unique if generated from email
        if (!usernameVal) {
          const { data: existingUsername } = await supabase.from('profiles').select('username').eq('username', proposedUsername).maybeSingle();
          if (existingUsername) {
            proposedUsername = `${proposedUsername}_${user.uid.substring(0,4)}`;
          }
        }

        const { error } = await supabase.from('profiles').insert({
          id: user.uid,
          email: user.email,
          username: proposedUsername,
          display_name: user.displayName || '',
          avatar_url: user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`,
          onboarding_completed: false
        });
        if (error) console.error("Error creating profile:", error);
      }
    } catch (err) {
      console.error("Error syncing profile to supabase:", err);
    }
  };

  const handleEmailAuth = async (e: any) => {
    e.preventDefault();
    if (!isLogin && !acceptedTerms) {
      return toast.error("Debes aceptar los Términos y Políticas para registrarte.");
    }
    setLoading(true);
    try {
      if (isLogin) {
        const { user } = await signInWithEmailAndPassword(auth, email, password);
        await syncProfileToSupabase(user);
      } else {
        const { user } = await createUserWithEmailAndPassword(auth, email, password);
        await syncProfileToSupabase(user, username);
      }
      toast.success("¡Bienvenido a Bloom!");
      navigate('/');
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    if (!isLogin && !acceptedTerms) {
      return toast.error("Debes aceptar los Términos y Políticas para registrarte.");
    }
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await syncProfileToSupabase(result.user);
      toast.success("¡Bienvenido a Bloom!");
      navigate('/');
    } catch (error: any) {
      if (error.code === 'auth/unauthorized-domain') {
        toast.error("Dominio no autorizado. En tu Firebase Console añade este dominio en Authentication > Settings > Authorized domains.", { duration: 6000 });
      } else {
        toast.error(error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-pink-50 px-4">
      <div className="bg-white p-8 rounded-[2rem] shadow-2xl w-full max-w-md text-center border border-pink-100">
        <h1 className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-rose-400 mb-2 tracking-tight">Bloom</h1>
        <p className="text-gray-500 mb-8 font-medium">Conecta con personas del mundo 🌸</p>
        
        <form onSubmit={handleEmailAuth} className="space-y-4">
          {!isLogin && (
            <input 
              type="text" 
              placeholder="Nombre de usuario" 
              className="w-full px-5 py-4 rounded-2xl bg-gray-50 border border-gray-100 focus:outline-none focus:ring-2 focus:ring-pink-400 transition-all text-gray-800 font-medium placeholder-gray-400"
              value={username} onChange={e => setUsername(e.target.value)} required 
            />
          )}
          <input 
            type="email" 
            placeholder="Correo electrónico" 
            className="w-full px-5 py-4 rounded-2xl bg-gray-50 border border-gray-100 focus:outline-none focus:ring-2 focus:ring-pink-400 transition-all text-gray-800 font-medium placeholder-gray-400"
            value={email} onChange={e => setEmail(e.target.value)} required 
          />
          <input 
            type="password" 
            placeholder="Contraseña" 
            className="w-full px-5 py-4 rounded-2xl bg-gray-50 border border-gray-100 focus:outline-none focus:ring-2 focus:ring-pink-400 transition-all text-gray-800 font-medium placeholder-gray-400"
            value={password} onChange={e => setPassword(e.target.value)} required 
          />
          
          {!isLogin && (
            <div className="flex items-start space-x-3 text-left py-2">
              <div 
                className={`relative w-6 h-6 rounded-md border-2 flex-shrink-0 cursor-pointer transition-colors ${acceptedTerms ? 'bg-pink-500 border-pink-500' : 'border-gray-300 bg-white'}`}
                onClick={() => setAcceptedTerms(!acceptedTerms)}
              >
                <motion.svg 
                  initial={false}
                  animate={acceptedTerms ? "checked" : "unchecked"}
                  className="absolute inset-0 w-full h-full text-white p-0.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <motion.path 
                    variants={{
                      checked: { pathLength: 1, opacity: 1 },
                      unchecked: { pathLength: 0, opacity: 0 }
                    }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    d="M20 6L9 17l-5-5"
                  />
                </motion.svg>
              </div>
              <p className="text-sm text-gray-500 font-medium leading-tight pt-0.5">
                He leído y acepto los <button type="button" onClick={() => setShowTerms(true)} className="text-pink-500 font-bold hover:underline">Términos y Políticas de Privacidad</button>
              </p>
            </div>
          )}

          <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-pink-500 to-rose-400 hover:from-pink-600 hover:to-rose-500 text-white font-bold py-4 rounded-2xl transition-all shadow-[0_8px_20px_rgba(244,114,182,0.3)] hover:shadow-[0_8px_25px_rgba(244,114,182,0.4)] hover:-translate-y-0.5 active:translate-y-0">
            {loading ? 'Cargando...' : (isLogin ? t('login') : t('register'))}
          </button>
        </form>

        <div className="mt-8 flex items-center justify-center space-x-4">
          <div className="h-px bg-gray-100 w-full"></div>
          <span className="text-gray-300 text-sm font-bold uppercase tracking-wider">O</span>
          <div className="h-px bg-gray-100 w-full"></div>
        </div>

        <button onClick={handleGoogleAuth} disabled={loading} className="mt-8 w-full flex items-center justify-center space-x-3 bg-white border-2 border-gray-100 hover:border-pink-100 hover:bg-pink-50/50 text-gray-700 font-bold py-4 rounded-2xl transition-all">
          <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-6 h-6" alt="Google" />
          <span>Continuar con Google</span>
        </button>

        <p className="mt-8 text-sm text-gray-500 font-medium">
          {isLogin ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?'} 
          <button onClick={() => { setIsLogin(!isLogin); setAcceptedTerms(false); }} className="text-pink-600 font-bold ml-1 hover:underline">
            {isLogin ? 'Regístrate' : 'Inicia Sesión'}
          </button>
        </p>
      </div>

      <AnimatePresence>
        {showTerms && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
              className="bg-white rounded-[2rem] p-8 max-w-lg w-full shadow-2xl"
            >
              <h2 className="text-2xl font-black text-gray-900 mb-4">Términos y Políticas de Privacidad</h2>
              <div className="text-gray-600 text-sm h-64 overflow-y-auto mb-6 pr-2 space-y-4">
                <p><strong>1. Aceptación de los Términos de Servicio</strong><br/>Al acceder o utilizar la plataforma Bloom ("la Aplicación", "el Servicio"), usted ("el Usuario") acepta estar legalmente vinculado por estos Términos y Condiciones y nuestra Política de Privacidad. Si no está de acuerdo con alguna parte de estos términos, no debe utilizar nuestros servicios. El acceso a Bloom está estrictamente reservado para personas mayores de 18 años.</p>
                <p><strong>2. Uso de la Ubicación y Privacidad de Datos</strong><br/>Bloom es una plataforma social diseñada para conectar personas. Para proporcionar la funcionalidad principal, Bloom solicitará acceso a su ubicación geográfica en tiempo real (GPS). Esta información se utiliza exclusivamente para mostrar la distancia aproximada entre usted y otros usuarios, facilitando las conexiones locales. Al aceptar estos términos, usted otorga su consentimiento explícito para la recopilación, procesamiento y almacenamiento temporal de sus datos de ubicación. Puede revocar este permiso en cualquier momento desde la configuración de su dispositivo, aunque esto limitará severamente la funcionalidad de la aplicación.</p>
                <p><strong>3. Conducta del Usuario y Contenido Generado por el Usuario (UGC)</strong><br/>Usted es el único responsable de cualquier contenido, mensaje, fotografía, perfil o información (colectivamente, "Contenido") que publique, envíe o muestre en Bloom. Está estrictamente prohibido utilizar el servicio para: (a) acosar, abusar, insultar, dañar, difamar, calumniar, menospreciar, intimidar o discriminar por motivos de género, orientación sexual, religión, etnia, raza, edad, origen nacional o discapacidad; (b) transmitir contenido sexualmente explícito, pornográfico u obsceno; (c) promover actividades ilegales o violencia; (d) suplantar la identidad de otra persona o entidad. Bloom emplea mecanismos de reporte y moderación, y se reserva el derecho absoluto de revisar, eliminar o rechazar cualquier Contenido, así como de suspender o cancelar su cuenta sin previo aviso si determinamos, a nuestra entera discreción, que ha violado estas políticas.</p>
                <p><strong>4. Propiedad Intelectual</strong><br/>Todo el diseño, código, interfaces y gráficos de Bloom son propiedad exclusiva de los desarrolladores de Bloom. El Contenido que usted proporciona sigue siendo de su propiedad, pero al publicarlo en Bloom, usted nos otorga una licencia mundial, no exclusiva, libre de regalías y transferible para usar, copiar, reproducir, procesar, adaptar, modificar, publicar, transmitir y mostrar dicho Contenido en relación con la prestación de nuestros servicios.</p>
                <p><strong>5. Limitación de Responsabilidad</strong><br/>Bloom se proporciona "tal cual" y "según disponibilidad", sin garantías de ningún tipo, ya sean expresas o implícitas. No garantizamos que el servicio será ininterrumpido, seguro o libre de errores. En la máxima medida permitida por la ley aplicable, Bloom y sus desarrolladores no serán responsables de ningún daño indirecto, incidental, especial, consecuente o punitivo, ni de ninguna pérdida de beneficios o ingresos, que surjan de su uso o incapacidad de usar la aplicación, interacciones con otros usuarios o cualquier contenido no autorizado.</p>
                <p><strong>6. Modificaciones a los Términos</strong><br/>Nos reservamos el derecho de modificar estos términos en cualquier momento. Si realizamos cambios materiales, le notificaremos a través de la aplicación. Su uso continuado de Bloom después de la entrada en vigor de los cambios constituye su aceptación de los nuevos términos.</p>
              </div>
              <button onClick={() => setShowTerms(false)} className="w-full bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold py-3 rounded-xl transition-colors">
                Cerrar
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
