import { ClerkProvider } from '@clerk/expo';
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

import { ClerkSessionBridge } from '@/components/auth/clerk-session-bridge';
import { SplashScreenOverlay } from '@/components/splash-screen';
import { ToastHost } from '@/components/toast/toast-host';
import { useCallAudioPresenceToast } from '@/hooks/use-call-audio-presence-toast';
import { useDmSans } from '@/hooks/use-dm-sans';
import { clerkTokenCache } from '@/services/auth/clerk-token-cache';
import { bootAppStorage } from '@/services/storage/boot-storage';
import { setToastsReady } from '@/stores/toast-store';

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '';

if (!publishableKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY. Add your key to .env.\nRun: 1) clerk auth login  2) clerk link  3) clerk env pull — then restart the dev server.',
  );
}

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

  useEffect(() => {
    if (!fontsLoaded) return;
    void bootAppStorage().finally(() => setStorageReady(true));
  }, [fontsLoaded]);

  useEffect(() => {
    if (!fontsLoaded || !storageReady) return;
    ExpoSplashScreen.hideAsync().catch(() => undefined);
  }, [fontsLoaded, storageReady]);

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
    <ClerkProvider publishableKey={publishableKey} tokenCache={clerkTokenCache}>
      <ClerkSessionBridge />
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
    </ClerkProvider>
  );
}
