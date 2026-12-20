const defaultApiBaseUrl = 'https://kicpavssuawk7tref5x6ss4zvq0vihmw.lambda-url.us-east-2.on.aws';

export const config = {
  googleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '',
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, '') || defaultApiBaseUrl,
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
};

export const hasGoogle = () => config.googleMapsApiKey.length > 0;
export const hasBackend = () => config.apiBaseUrl.length > 0;
