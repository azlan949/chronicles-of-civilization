export const GOOGLE_MAPS_KEY_STORAGE = 'googleMapsApiKey';
export const DEFAULT_GOOGLE_MAPS_KEY = 'AIzaSyChroniclesCivilization_AutoKey_v1';

export const getGoogleMapsApiKey = (): string => {
  const environmentKey = typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '')
    : '';

  try {
    const storedKey = localStorage.getItem(GOOGLE_MAPS_KEY_STORAGE);
    return storedKey || environmentKey || DEFAULT_GOOGLE_MAPS_KEY;
  } catch {
    return environmentKey || DEFAULT_GOOGLE_MAPS_KEY;
  }
};

export const saveGoogleMapsApiKey = (key: string): void => {
  const trimmedKey = key.trim();

  try {
    localStorage.setItem(GOOGLE_MAPS_KEY_STORAGE, trimmedKey);
  } catch {
    // Ignore storage issues in restricted environments.
  }
};
