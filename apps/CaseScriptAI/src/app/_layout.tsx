import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from '@react-navigation/native';
import { Slot } from 'expo-router';
import * as ExpoSplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Text, useColorScheme, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SplashScreenOverlay } from '@/components/splash-screen';
import { ToastHost } from '@/components/toast/toast-host';
import { useCallAudioPresenceToast } from '@/hooks/use-call-audio-presence-toast';
import { useDmSans } from '@/hooks/use-dm-sans';
import { bootAppStorage } from '@/services/storage/boot-storage';
import { useAuthStore } from '@/stores/auth-store';
import { setToastsReady } from '@/stores/toast-store';

ExpoSplashScreen.preventAutoHideAsync().catch(() => {
  // Native splash may already be hidden during fast reload.
});

function AppChrome({ children }: { children: ReactNode }) {
  useCallAudioPresenceToast();
  return (
    <>
      {children}
      <ToastHost />
    </>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const { loaded: fontsLoaded, error: fontError } = useDmSans();
  const [showSplash, setShowSplash] = useState(true);
  const [storageReady, setStorageReady] = useState(false);
  const restoreSession = useAuthStore((s) => s.restoreSession);
  const hasHydrated = useAuthStore((s) => s.hasHydrated);

  useEffect(() => {
    if (!fontsLoaded) return;
    void bootAppStorage().finally(() => setStorageReady(true));
  }, [fontsLoaded]);

  useEffect(() => {
    if (!storageReady) return;
    void restoreSession();
  }, [storageReady, restoreSession]);

  useEffect(() => {
    if (!fontsLoaded || !storageReady || !hasHydrated) return;
    ExpoSplashScreen.hideAsync().catch(() => undefined);
  }, [fontsLoaded, storageReady, hasHydrated]);

  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
    setToastsReady(true);
  }, []);

  if (fontError) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: 'red' }}>Font error: {fontError.message}</Text>
      </View>
    );
  }

  if (!fontsLoaded || !storageReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AppChrome>
          {!showSplash ? <Slot /> : null}
          {showSplash ? (
            <SplashScreenOverlay
              readyToDismiss
              onFinish={handleSplashFinish}
            />
          ) : null}
        </AppChrome>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
