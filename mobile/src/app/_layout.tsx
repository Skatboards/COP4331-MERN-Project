import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { AuthProvider } from '../auth/AuthProvider';
import { PreferencesProvider } from '../preferences/PreferencesProvider';

export default function RootLayout() {
  return(
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PreferencesProvider>
        <AuthProvider>
          <Stack screenOptions={{ headerShown: false }} />
        </AuthProvider>
      </PreferencesProvider>
    </GestureHandlerRootView>
  );
}
