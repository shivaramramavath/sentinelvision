import axios from 'axios';
import { API_BASE_URL, API_TIMEOUT_MS } from './axios.config';
import { attachEnvelopeInterceptors } from './axios.interceptors';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

attachEnvelopeInterceptors(apiClient);
