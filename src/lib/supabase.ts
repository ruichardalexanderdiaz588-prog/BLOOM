import { createClient } from '@supabase/supabase-js';

// Usamos la URL y llave que nos proporcionó el usuario en el prompt.
const supabaseUrl = (import.meta as any).env.VITE_SUPABASE_URL || 'https://nmxupmcmzemctqhmystg.supabase.co';
const supabaseKey = (import.meta as any).env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_TRi7Y_M2LYmlIwLwsjIfqA_5Z1rsASG';

export const supabase = createClient(supabaseUrl, supabaseKey);

// Helper to convert File to Base64 in case Supabase Storage fails or is misconfigured
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
}

// Utilidad para subir fotos al bucket de Supabase con fallback a Base64
export async function uploadMedia(file: File, path: string): Promise<string | null> {
  try {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`;
    const filePath = `${path}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('bloom_media')
      .upload(filePath, file);

    if (uploadError) {
      console.warn('Storage upload failed, falling back to base64:', uploadError.message);
      return await fileToBase64(file);
    }

    const { data } = supabase.storage.from('bloom_media').getPublicUrl(filePath);
    return data.publicUrl;
  } catch (error) {
    console.error('Error uploading media, using base64 fallback:', error);
    try {
      return await fileToBase64(file);
    } catch (b64Err) {
      console.error('Base64 fallback failed:', b64Err);
      return null;
    }
  }
}
