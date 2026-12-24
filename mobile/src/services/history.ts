import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import type { LanguageCode } from '@/types/pipeline';

import { getSettings } from './settings';

export interface HistoryItem {
  id: number;
  /** Milliseconds since 1970. */
  at: number;
  mode: 'live' | 'call';
  source: LanguageCode;
  bn: string;
  en: string;
}

const MAX_ITEMS = 500;
let database: SQLiteDatabase | null = null;

function db(): SQLiteDatabase {
  if (!database) {
    database = openDatabaseSync('history.db');
    database.execSync(
      `CREATE TABLE IF NOT EXISTS sentences (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        at INTEGER NOT NULL,
        mode TEXT NOT NULL,
        source TEXT NOT NULL,
        bn TEXT NOT NULL,
        en TEXT NOT NULL
      )`,
    );
  }
  return database;
}

/** Saves text only, never sound, and only when the user has turned history on. */
export function saveSentence(item: Omit<HistoryItem, 'id' | 'at'>): void {
  if (!getSettings().keepHistory) return;
  try {
    insert(item);
  } catch (e) {
    // A full phone must not stop the conversation.
    console.warn('History was not saved', e);
  }
}

function insert(item: Omit<HistoryItem, 'id' | 'at'>): void {
  db().runSync(
    'INSERT INTO sentences (at, mode, source, bn, en) VALUES (?, ?, ?, ?, ?)',
    Date.now(), item.mode, item.source, item.bn, item.en,
  );
  db().runSync(
    'DELETE FROM sentences WHERE id NOT IN (SELECT id FROM sentences ORDER BY id DESC LIMIT ?)',
    MAX_ITEMS,
  );
}

export function listSentences(): HistoryItem[] {
  return db().getAllSync<HistoryItem>('SELECT * FROM sentences ORDER BY id DESC');
}

export function deleteSentence(id: number): void {
  db().runSync('DELETE FROM sentences WHERE id = ?', id);
}

export function deleteAllSentences(): void {
  db().execSync('DELETE FROM sentences; VACUUM;');
}
