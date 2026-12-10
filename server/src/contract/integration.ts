/** Интеграция с RO App: журнал синхронизации и настройки системы. */

export type SyncSource = 'webhook' | 'manual' | 'nightly';

export interface SyncLogEntry {
  id: string;
  at: string;
  source: SyncSource;
  ok: boolean;
  added: number;
  updated: number;
  message?: string;
}

export interface Settings {
  orgName: string;
  currency: string;
  timeZone: string;
  dateFormat: string;
  nightlySyncTime: string;
  webhookUrl: string;
  webhookEnabled: boolean;
}
