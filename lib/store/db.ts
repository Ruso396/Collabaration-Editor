import Dexie, { type Table } from 'dexie';

export interface SyncQueueItem {
  id?: number;
  documentId: string;
  operation: string; // JSON string of operation/content
  timestamp: number;
  synced: boolean;
}

export interface OfflineDocument {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
  version: number;
}

export class EditorDatabase extends Dexie {
  syncQueue!: Table<SyncQueueItem, number>;
  documents!: Table<OfflineDocument, string>;

  constructor() {
    super('EditorDatabase');
    
    this.version(2).stores({
      syncQueue: '++id, documentId, timestamp, synced',
      documents: 'id, title, updatedAt, version'
    });
  }
}

export const db = new EditorDatabase();
