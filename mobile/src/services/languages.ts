import type { LanguageCode } from '@/types/pipeline';

export const otherLanguage = (language: LanguageCode): LanguageCode => (language === 'bn' ? 'en' : 'bn');
