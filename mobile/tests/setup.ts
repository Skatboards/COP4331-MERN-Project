process.env.EXPO_PUBLIC_API_URL ??= 'https://api.example.invalid/api';
process.env.EXPO_PUBLIC_ENVIRONMENT ??= 'development';

// React Native normally defines this global at bundle time. The runtime-config
// cache only uses it to decide whether a failed persistence operation is logged.
Object.defineProperty(globalThis, '__DEV__', {
  configurable: true,
  value: false,
});
