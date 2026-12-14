// Keys are read from .env (see .env.example). Every integration degrades to local sample data when its key is empty.
export const config = {
  googleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '',
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? '',
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
};

export const hasGoogle = () => config.googleMapsApiKey.length > 0;
export const hasBackend = () => config.apiBaseUrl.length > 0;
