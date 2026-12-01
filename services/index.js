import { mockAdapter } from './mock-adapter.js';
import { supabaseAdapter } from './supabase-adapter.js';

const config = window.JW_COORDINATOR_CONFIG || {};
const useMock = config.mode === 'mock';
export const services = useMock ? mockAdapter : supabaseAdapter;
export const DATA_MODE = useMock ? 'MOCK DEMO' : 'SUPABASE LIVE';
