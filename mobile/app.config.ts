import type { ExpoConfig } from 'expo/config';

type PublicEnvironment = 'development' | 'preview' | 'production';

const environments: PublicEnvironment[] = ['development', 'preview', 'production'];
const environment = process.env.EXPO_PUBLIC_ENVIRONMENT as PublicEnvironment | undefined;
const apiUrl = process.env.EXPO_PUBLIC_API_URL;
const projectId = process.env.EXPO_PROJECT_ID?.trim();
const owner = process.env.EXPO_OWNER?.trim();

if (!environment || !environments.includes(environment)) {
  throw new Error(
    `Invalid mobile configuration: EXPO_PUBLIC_ENVIRONMENT must be one of: ${environments.join(', ')}.`,
  );
}
if (!apiUrl?.trim()) {
  throw new Error('Invalid mobile configuration: EXPO_PUBLIC_API_URL is required. See mobile/.env.example.');
}
try {
  const parsedApiUrl = new URL(apiUrl.trim());
  if (!['http:', 'https:'].includes(parsedApiUrl.protocol) || parsedApiUrl.username ||
      parsedApiUrl.password || parsedApiUrl.search || parsedApiUrl.hash) {
    throw new Error();
  }
} catch {
  throw new Error(
    'Invalid mobile configuration: EXPO_PUBLIC_API_URL must be an absolute HTTP or HTTPS URL without credentials, a query, or a fragment.',
  );
}
if (projectId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId)) {
  throw new Error('Invalid mobile configuration: EXPO_PROJECT_ID must be an Expo project UUID.');
}
if (owner && !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(owner)) {
  throw new Error('Invalid mobile configuration: EXPO_OWNER contains unsupported characters.');
}

type NativeIdentity = Pick<ExpoConfig, 'name' | 'scheme'> & {
  androidPackage: string;
  iosBundleIdentifier: string;
};

const identities: Record<PublicEnvironment, NativeIdentity> = {
  development: {
    name: 'Sweeple Dev',
    scheme: 'mobile-dev',
    androidPackage: 'com.example.sweeple.dev',
    iosBundleIdentifier: 'com.example.sweeple.dev',
  },
  preview: {
    name: 'Sweeple Preview',
    scheme: 'mobile-preview',
    androidPackage: 'com.example.sweeple.preview',
    iosBundleIdentifier: 'com.example.sweeple.preview',
  },
  production: {
    name: 'Sweeple',
    scheme: 'mobile',
    androidPackage: 'com.example.sweeple',
    iosBundleIdentifier: 'com.example.sweeple',
  },
};

const identity = identities[environment];
const easProjectConfig: Partial<ExpoConfig> = projectId ? {
  extra: {
    eas: { projectId },
  },
} : {};

const config: ExpoConfig = {
  name: identity.name,
  slug: 'mobile',
  ...(owner ? { owner } : {}),
  ...easProjectConfig,
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: identity.scheme,
  userInterfaceStyle: 'automatic',
  ios: {
    icon: './assets/expo.icon',
    bundleIdentifier: identity.iosBundleIdentifier,
  },
  android: {
    adaptiveIcon: {
      backgroundColor: '#c9f36b',
      foregroundImage: './assets/images/android-icon-foreground.png',
    },
    predictiveBackGestureEnabled: false,
    package: identity.androidPackage,
  },
  web: {
    output: 'server',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-asset',
    [
      'expo-audio',
      {
        microphonePermission: false,
        recordAudioAndroid: false,
        enableBackgroundRecording: false,
        enableBackgroundPlayback: false,
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash-icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: '#c9f36b',
        dark: { backgroundColor: '#c9f36b' },
      },
    ],
    'expo-status-bar',
    'expo-secure-store',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
};

export default config;
