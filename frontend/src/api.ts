import axios from 'axios';
import { createAuthKit, installAuthInterceptor } from '@apta/pms-ui-auth';

export const api = axios.create({
  baseURL: '/api/v1',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
  timeout: 10000,
});

/** Token store (localStorage, prefix `dm`), auth API client and cross-tab refresher of @apta/pms-ui-auth. */
export const authKit = createAuthKit({ http: api, prefix: 'dm' });

// A refused refresh clears the store, and AuthProvider then shows the login page.
installAuthInterceptor(api, authKit);

// Multipart uploads: let the browser set the boundary (the Bearer token is added by the auth interceptor).
api.interceptors.request.use((config) => {
  if (config.data instanceof FormData && config.headers) {
    delete config.headers['Content-Type'];
  }
  return config;
});
