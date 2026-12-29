import { config } from '../config.js';
import { localStore } from './localStore.js';
import { supabaseStore } from './supabaseStore.js';

export function getStore() {
  return config.storageMode === 'supabase' ? supabaseStore : localStore;
}
