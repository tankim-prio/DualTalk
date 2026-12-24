import { useColorScheme } from 'react-native';

/** Colours of the approved design. Teal = side by side, blue = far away. */
export const TEAL = '#0B6E66';
export const BLUE = '#2451B8';
export const AMBER = '#F5B63F';
export const CORAL = '#C2451F';
export const RED = '#B42318';
export const INK = '#10252E';

export function usePalette() {
  return useColorScheme() === 'dark'
    ? { page: '#0E1F28', callPage: '#101C38', card: '#1E3947', text: '#EEF5F4', muted: '#B4C5CA' }
    : { page: '#E4F3F0', callPage: '#E8F0FD', card: '#FFFFFF', text: INK, muted: '#4B5F66' };
}
