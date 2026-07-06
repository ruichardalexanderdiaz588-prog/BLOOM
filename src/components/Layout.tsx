import { Outlet, NavLink } from 'react-router-dom';
import { Home, Map, PlusSquare, MessageCircle, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function Layout() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col h-screen bg-pink-50 text-gray-900 overflow-hidden font-sans">
      <main className="flex-1 overflow-y-auto pb-16">
        <Outlet />
      </main>
      
      <nav className="fixed bottom-0 w-full bg-white border-t border-pink-200 flex justify-around items-center h-16 px-2 shadow-[0_-4px_10px_rgba(0,0,0,0.05)] z-50">
        <NavLink to="/" className={({ isActive }) => `flex flex-col items-center justify-center w-full h-full ${isActive ? 'text-pink-600' : 'text-gray-400 hover:text-pink-400'}`}>
          <Home className="w-6 h-6" />
          <span className="text-[10px] mt-1 font-medium">{t('home')}</span>
        </NavLink>
        
        <NavLink to="/connect" className={({ isActive }) => `flex flex-col items-center justify-center w-full h-full ${isActive ? 'text-pink-600' : 'text-gray-400 hover:text-pink-400'}`}>
          <Map className="w-6 h-6" />
          <span className="text-[10px] mt-1 font-medium">{t('connect')}</span>
        </NavLink>
        
        <NavLink to="/publish" className={({ isActive }) => `flex flex-col items-center justify-center w-full h-full ${isActive ? 'text-pink-600' : 'text-gray-400 hover:text-pink-400'}`}>
          <PlusSquare className="w-6 h-6" />
          <span className="text-[10px] mt-1 font-medium">{t('publish')}</span>
        </NavLink>
        
        <NavLink to="/chats" className={({ isActive }) => `flex flex-col items-center justify-center w-full h-full ${isActive ? 'text-pink-600' : 'text-gray-400 hover:text-pink-400'}`}>
          <MessageCircle className="w-6 h-6" />
          <span className="text-[10px] mt-1 font-medium">{t('chats')}</span>
        </NavLink>
        
        <NavLink to="/profile" className={({ isActive }) => `flex flex-col items-center justify-center w-full h-full ${isActive ? 'text-pink-600' : 'text-gray-400 hover:text-pink-400'}`}>
          <User className="w-6 h-6" />
          <span className="text-[10px] mt-1 font-medium">{t('profile')}</span>
        </NavLink>
      </nav>
    </div>
  );
}
