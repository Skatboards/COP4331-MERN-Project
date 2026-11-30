import { apiRequest } from './client';

export type RuntimeConfig = {
  launchDate: string;
  boardTimezone: string;
};

export function getRuntimeConfig() {
  return apiRequest<RuntimeConfig>('/config');
}
