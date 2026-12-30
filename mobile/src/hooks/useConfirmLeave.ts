import { useCallback, useEffect } from 'react';
import { Alert, BackHandler } from 'react-native';

import { useStrings } from '@/localization/useStrings';

/** Asks before the phone's back button ends a conversation. Returns the same question for buttons on screen. */
export function useConfirmLeave(options: { active: boolean; title: string; body: string; onLeave: () => void }) {
  const { active, title, body, onLeave } = options;
  const t = useStrings();

  const ask = useCallback(() => {
    Alert.alert(title, body, [
      { text: t.stay, style: 'cancel' },
      { text: t.endTalk, style: 'destructive', onPress: onLeave },
    ]);
  }, [title, body, onLeave, t]);

  useEffect(() => {
    if (!active) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      ask();
      return true;
    });
    return () => subscription.remove();
  }, [active, ask]);

  return ask;
}
