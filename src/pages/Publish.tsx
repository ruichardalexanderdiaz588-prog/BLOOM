import { useState } from 'react';
import { supabase, uploadMedia } from '../lib/supabase';
import { useStore } from '../store';
import { ImagePlus, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';

export default function Publish() {
  const { user } = useStore();
  const navigate = useNavigate();
  const { t } = useTranslation();
  
  const [content, setContent] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const handleImageSelect = (e: any) => {
    if (e.target.files) {
      const selected = Array.from(e.target.files) as File[];
      if (images.length + selected.length > 2) {
        toast.error("Máximo 2 fotos permitidas");
        return;
      }
      const updatedImages = [...images, ...selected].slice(0, 2);
      setImages(updatedImages);

      // Generate base64 previews
      const newPreviews: string[] = [];
      updatedImages.forEach((file) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          newPreviews.push(reader.result as string);
          if (newPreviews.length === updatedImages.length) {
            setPreviews(newPreviews);
          }
        };
        reader.readAsDataURL(file);
      });
    }
  };

  const removeImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
    setPreviews(previews.filter((_, i) => i !== index));
  };

  const handlePublish = async () => {
    if (!user) return toast.error("Debes iniciar sesión");
    if (!content.trim() && images.length === 0) return toast.error("Añade algo para publicar");
    if (content.length > 800) return toast.error("Máximo 800 caracteres");

    setLoading(true);
    try {
      let imageUrls: string[] = [];
      
      for (const file of images) {
        const url = await uploadMedia(file, `posts/${user.uid}`);
        if (url) imageUrls.push(url);
      }

      const { error } = await supabase.from('posts').insert({
        user_id: user.uid,
        content,
        images: imageUrls,
      });

      if (error) throw error;
      
      toast.success("¡Publicado!");
      navigate('/');
    } catch (e: any) {
      toast.error(e.message || "Error al publicar");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white min-h-screen">
      <div className="px-4 py-3 border-b border-pink-100 flex justify-between items-center sticky top-0 bg-white z-10">
        <h1 className="text-xl font-bold text-gray-900">Crear Publicación</h1>
        <button 
          onClick={handlePublish} 
          disabled={loading || (!content.trim() && images.length === 0)}
          className="bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold py-1.5 px-4 rounded-full transition-colors"
        >
          {loading ? '...' : t('publish_now')}
        </button>
      </div>

      <div className="p-4">
        <textarea
          placeholder="¿Qué estás pensando? Puedes usar #hashtags y mencionar..."
          className="w-full h-32 resize-none outline-none text-lg placeholder-gray-400"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          maxLength={800}
        />
        <div className="text-right text-xs text-gray-400 font-medium">
          {content.length}/800
        </div>

        {previews.length > 0 && (
          <div className="mt-4 flex space-x-2">
            {previews.map((src, idx) => (
              <div key={idx} className="relative w-24 h-24">
                <img src={src} alt="Preview" className="w-full h-full object-cover rounded-xl" />
                <button 
                  onClick={() => removeImage(idx)} 
                  className="absolute -top-2 -right-2 bg-gray-900 text-white p-1 rounded-full hover:bg-gray-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 border-t border-pink-50 pt-4 flex space-x-4">
          <label className="flex items-center space-x-2 text-pink-600 cursor-pointer hover:bg-pink-50 p-2 rounded-xl transition-colors">
            <ImagePlus className="w-6 h-6" />
            <span className="font-medium">Foto (Máx 2)</span>
            <input type="file" accept="image/*" multiple className="hidden" onChange={handleImageSelect} />
          </label>
        </div>
      </div>
    </div>
  );
}
