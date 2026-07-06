import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { auth } from './lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { useStore } from './store';
import { supabase } from './lib/supabase';
import './i18n';

// Components
import Layout from './components/Layout';
import AuthPage from './pages/Auth';
import Home from './pages/Home';
import Connect from './pages/Connect';
import Publish from './pages/Publish';
import ChatsList from './pages/Chats';
import ChatView from './pages/ChatView';
import Profile from './pages/Profile';
import UserProfile from './pages/UserProfile';
import Onboarding from './components/Onboarding';
import Admin from './pages/Admin';

export default function App() {
  const { user, setUser } = useStore();
  const [loading, setLoading] = useState(true);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      
      if (currentUser) {
        // Verificar si completó el onboarding
        const { data, error } = await supabase.from('profiles').select('onboarding_completed').eq('id', currentUser.uid).maybeSingle();
        if (!data || data.onboarding_completed === false) {
          setNeedsOnboarding(true);
        } else {
          setNeedsOnboarding(false);
        }
      } else {
        setNeedsOnboarding(false);
      }
      
      setLoading(false);
    });
    return () => unsubscribe();
  }, [setUser]);

  if (loading) return <div className="h-screen w-screen flex flex-col items-center justify-center bg-pink-50">
    <div className="w-12 h-12 border-4 border-pink-300 border-t-pink-600 rounded-full animate-spin mb-4"></div>
    <div className="text-pink-600 font-bold text-xl">Iniciando Bloom 🌸...</div>
  </div>;

  return (
    <BrowserRouter>
      <Toaster position="top-center" 
        toastOptions={{
          style: {
            borderRadius: '16px',
            background: '#333',
            color: '#fff',
            fontWeight: 'bold'
          },
        }}
      />
      
      {needsOnboarding ? (
        <Onboarding onComplete={() => setNeedsOnboarding(false)} />
      ) : (
        <Routes>
          {!user ? (
            <Route path="*" element={<AuthPage />} />
          ) : (
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/connect" element={<Connect />} />
              <Route path="/publish" element={<Publish />} />
              <Route path="/chats" element={<ChatsList />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/user/:id" element={<UserProfile />} />
              <Route path="/admin" element={<Admin />} />
            </Route>
          )}
          <Route path="/chat/:id" element={user ? <ChatView /> : <Navigate to="/" />} />
        </Routes>
      )}
    </BrowserRouter>
  );
}
