-- ==========================================
-- SCRIPT PARA SOLUCIONAR ERRORES DE SUPABASE
-- Ejecuta este código en el SQL Editor:
-- ==========================================

-- 1. Crear tabla feedbacks (Corregida)
CREATE TABLE IF NOT EXISTS feedbacks (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
  content TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 2. Crear tabla reports (Corregida)
CREATE TABLE IF NOT EXISTS reports (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  reporter_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
  reported_user_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
  post_id UUID REFERENCES posts(id) ON DELETE CASCADE,
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 3. Crear el bucket de Storage (si no existe)
INSERT INTO storage.buckets (id, name, public) VALUES ('bloom_media', 'bloom_media', true) ON CONFLICT (id) DO NOTHING;

-- Dar permisos públicos al bucket
CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'bloom_media');
CREATE POLICY "Public Insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'bloom_media');
CREATE POLICY "Public Update" ON storage.objects FOR UPDATE USING (bucket_id = 'bloom_media');
CREATE POLICY "Public Delete" ON storage.objects FOR DELETE USING (bucket_id = 'bloom_media');

-- 4. SOLUCIONAR ERROR DE SEGURIDAD (RLS)
-- Esto permite que Firebase Auth guarde los datos en Supabase sin problemas:
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE posts DISABLE ROW LEVEL SECURITY;
ALTER TABLE feedbacks DISABLE ROW LEVEL SECURITY;
ALTER TABLE reports DISABLE ROW LEVEL SECURITY;
ALTER TABLE likes DISABLE ROW LEVEL SECURITY;
ALTER TABLE comments DISABLE ROW LEVEL SECURITY;
ALTER TABLE blocks DISABLE ROW LEVEL SECURITY;
ALTER TABLE chats DISABLE ROW LEVEL SECURITY;
ALTER TABLE messages DISABLE ROW LEVEL SECURITY;
