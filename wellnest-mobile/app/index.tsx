import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import { mobileTheme } from '@/theme/tokens';

export default function EntryRoute() {
  const { actor, isReady } = useMobileAuth();

  if (!isReady) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={mobileTheme.colors.teal} />
      </View>
    );
  }

  return <Redirect href={actor ? '/(patient)' : '/(auth)/invite'} />;
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: mobileTheme.colors.canvas,
  },
});
