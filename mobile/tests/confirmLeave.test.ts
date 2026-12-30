import { Alert, BackHandler } from 'react-native';

import { useConfirmLeave } from '@/hooks/useConfirmLeave';

import { renderHook } from './renderHook';

jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null } }));

it.each([true, false])('asks before the back button ends a conversation (active: %s)', async (active) => {
  let back: () => unknown = () => undefined;
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
    back = () => handler({} as never);
    return { remove: jest.fn() };
  });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  alert.mockClear();
  const onLeave = jest.fn();
  await renderHook(() => useConfirmLeave({ active, title: 'End?', body: '', onLeave }));
  expect(back()).toBe(active ? true : undefined);
  expect(alert).toHaveBeenCalledTimes(active ? 1 : 0);
  expect(onLeave).not.toHaveBeenCalled();
  if (active) {
    alert.mock.calls[0][2]?.[1].onPress?.();
    expect(onLeave).toHaveBeenCalledTimes(1);
  }
});
