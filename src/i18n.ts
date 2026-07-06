import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  es: {
    translation: {
      home: "Inicio",
      connect: "Conecta",
      publish: "Publica",
      chats: "Chats",
      profile: "Perfil",
      login: "Iniciar Sesión",
      register: "Registrarse",
      settings: "Ajustes",
      logout: "Cerrar Sesión",
      made_by: "HECHO POR RUIWORKS 🛠️",
      blocked_users: "Usuarios Bloqueados",
      terms: "Términos y Servicios",
      privacy: "Políticas de Privacidad",
      edit_profile: "Editar Perfil",
      language: "Idioma",
      publish_now: "Publicar ya",
      sending: "Enviando...",
      sent: "Enviado",
      read: "Leído",
      report: "Reportar",
      block: "Bloquear",
      location_warning: "ADVERTENCIA: Compartir tu ubicación revelará tu posición exacta actual a este usuario. Sé consciente de las consecuencias. No somos responsables de lo que pase. ¿Deseas continuar?"
    }
  },
  en: {
    translation: {
      home: "Home",
      connect: "Connect",
      publish: "Publish",
      chats: "Chats",
      profile: "Profile",
      login: "Login",
      register: "Register",
      settings: "Settings",
      logout: "Logout",
      made_by: "MADE BY RUIWORKS 🛠️",
      blocked_users: "Blocked Users",
      terms: "Terms of Service",
      privacy: "Privacy Policy",
      edit_profile: "Edit Profile",
      language: "Language",
      publish_now: "Publish now",
      sending: "Sending...",
      sent: "Sent",
      read: "Read",
      report: "Report",
      block: "Block",
      location_warning: "WARNING: Sharing your location will reveal your exact current position to this user. Be aware of the consequences. We are not responsible for what happens. Do you wish to continue?"
    }
  },
  ru: {
    translation: {
      home: "Главная",
      connect: "Связь",
      publish: "Опубликовать",
      chats: "Чаты",
      profile: "Профиль",
      made_by: "СДЕЛАНО RUIWORKS 🛠️"
    }
  },
  de: {
    translation: {
      home: "Startseite",
      connect: "Verbinden",
      publish: "Veröffentlichen",
      chats: "Chats",
      profile: "Profil",
      made_by: "HERGESTELLT VON RUIWORKS 🛠️"
    }
  }
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: "es", // idioma por defecto
    fallbackLng: "en",
    interpolation: {
      escapeValue: false 
    }
  });

export default i18n;
