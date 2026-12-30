import type { LanguageCode } from '@/types/pipeline';

/** Each name is written in its own language, so everyone finds theirs. */
export const APP_LANGUAGES: { value: LanguageCode; label: string }[] = [
  { value: 'bn', label: 'বাংলা' },
  { value: 'en', label: 'English' },
];
