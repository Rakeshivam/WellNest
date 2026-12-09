import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { useFonts } from 'expo-font';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MobileAuthProvider } from '@/components/providers/MobileAuthProvider';
import { BiometricLockOverlay } from '@/components/ui/BiometricLockOverlay';
import { registerPrivacyNotificationHandler } from '@/services/notifications/privacyPushHandler';
import { mobileTheme } from '@/theme/tokens';

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
          },
        },
      }),
  );

  useFonts({
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  useEffect(() => {
    registerPrivacyNotificationHandler();
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <MobileAuthProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: mobileTheme.colors.canvas },
            }}
          >
            <Stack.Screen name="(patient)" />
            <Stack.Screen name="(auth)/invite" />
            <Stack.Screen name="timeline" />
            <Stack.Screen name="tracker" />
            <Stack.Screen name="surgery" />
            <Stack.Screen name="appointments" />
            <Stack.Screen name="journal" />
            <Stack.Screen name="privacy" />
            <Stack.Screen name="profile" />
          </Stack>
          <BiometricLockOverlay />
        </MobileAuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
