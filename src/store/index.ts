import { create } from 'zustand';
import { User as FirebaseUser } from 'firebase/auth';

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  display_name: string;
  avatar_url: string;
  banner_url: string;
  bio: string;
  country: string;
  lat: number;
  lng: number;
  age: number;
  sexual_orientation: string;
  emotional_state: string;
  hashtags: string[];
  language: string;
}

interface AppState {
  user: FirebaseUser | null;
  profile: UserProfile | null;
  setUser: (user: FirebaseUser | null) => void;
  setProfile: (profile: UserProfile | null) => void;
  location: { lat: number; lng: number; country: string } | null;
  setLocation: (loc: { lat: number; lng: number; country: string }) => void;
}

export const useStore = create<AppState>((set) => ({
  user: null,
  profile: null,
  setUser: (user) => set({ user }),
  setProfile: (profile) => set({ profile }),
  location: null,
  setLocation: (location) => set({ location }),
}));
