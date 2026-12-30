import { DEFAULT_SETTINGS, readSettings } from '@/services/settings';
import { cleanCode } from '@/services/transport/rooms';

jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: {} }));

describe('saved settings', () => {
  it('saves nothing about conversations until it is turned on', () => {
    expect(readSettings(null).keepHistory).toBe(false);
  });

  it('keeps valid choices and replaces damaged ones', () => {
    expect(readSettings('{"engine":"tiny","rate":0.75,"keepHistory":true,"appLanguage":"bn","myLanguage":"en"}')).toEqual({
      engine: 'tiny', rate: 0.75, keepHistory: true, appLanguage: 'bn', myLanguage: 'en',
    });
    expect(readSettings('{"engine":"huge","rate":"x","keepHistory":1,"myLanguage":"hi"}')).toEqual(DEFAULT_SETTINGS);
    expect(readSettings('not json')).toEqual(DEFAULT_SETTINGS);
  });
});

it('accepts a room code however it is typed', () => {
  expect(cleanCode(' k7q-h3m ')).toBe('K7QH3M');
});
