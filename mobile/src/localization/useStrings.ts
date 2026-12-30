import { useSettings } from '@/services/settings';

import { type Strings, stringsFor } from './strings';

/** Texts in the language chosen inside the app. */
export function useStrings(): Strings {
  return stringsFor(useSettings().appLanguage);
}
