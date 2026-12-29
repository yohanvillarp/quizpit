import axios from 'axios';

const rawEngineUrl = (
  import.meta.env.VITE_ENGINE_URL || 'http://localhost:3002/api'
).replace(/\/+$/, '');

const ENGINE_BASE_URL = rawEngineUrl.endsWith('/api')
  ? rawEngineUrl
  : `${rawEngineUrl}/api`;

export const engineClient = axios.create({
  baseURL: ENGINE_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});
