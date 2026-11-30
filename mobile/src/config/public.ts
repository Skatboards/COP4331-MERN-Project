export type PublicEnvironment = 'development' | 'preview' | 'production';

export type PublicConfig = {
  apiUrl: string;
  environment: PublicEnvironment;
};

const ENVIRONMENTS: PublicEnvironment[] = ['development', 'preview', 'production'];

function configurationError(message: string): Error {
  return new Error(`Invalid mobile configuration: ${message}`);
}

function normalizeApiUrl(value: string | undefined): string {
  if (!value?.trim()) {
    throw configurationError('EXPO_PUBLIC_API_URL is required. See mobile/.env.example.');
  }

  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw configurationError('EXPO_PUBLIC_API_URL must be an absolute HTTP or HTTPS URL.');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw configurationError('EXPO_PUBLIC_API_URL must use http: or https:.');
  }
  if (url.username || url.password || url.search || url.hash) {
    throw configurationError('EXPO_PUBLIC_API_URL cannot contain credentials, a query, or a fragment.');
  }

  url.pathname = url.pathname.replace(/\/+$/, '');
  return url.toString().replace(/\/$/, '');
}

function readEnvironment(value: string | undefined): PublicEnvironment {
  if (!ENVIRONMENTS.includes(value as PublicEnvironment)) {
    throw configurationError(
      `EXPO_PUBLIC_ENVIRONMENT must be one of: ${ENVIRONMENTS.join(', ')}.`,
    );
  }
  return value as PublicEnvironment;
}

export function readPublicConfig(values: {
  apiUrl: string | undefined;
  environment: string | undefined;
}): PublicConfig {
  return {
    apiUrl: normalizeApiUrl(values.apiUrl),
    environment: readEnvironment(values.environment),
  };
}

// Expo replaces statically referenced EXPO_PUBLIC_* values in the application
// bundle. Configuration is validated as this module loads, before any request.
export const publicConfig = readPublicConfig({
  apiUrl: process.env.EXPO_PUBLIC_API_URL,
  environment: process.env.EXPO_PUBLIC_ENVIRONMENT,
});
