import { useRouter } from 'expo-router';
import { ArrowLeft, Bell } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mobileTheme } from '@/theme/tokens';
import { WellnestWordmark } from './BrandMark';

export interface WellnestHeaderProps {
  readonly showBack?: boolean;
  readonly showProfileAndPrivacy?: boolean;
  readonly onBackPress?: () => void;
}

/**
 * Primary mobile top bar with optional back navigation, Profile link, and privacy status trigger.
 */
export function WellnestHeader({
  showBack = false,
  showProfileAndPrivacy = false,
  onBackPress,
}: WellnestHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrapper, { paddingTop: Math.max(insets.top, 8) }]}>
      <View style={styles.row}>
        <View style={styles.left}>
          {showBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={6}
              onPress={() => {
                if (onBackPress) {
                  onBackPress();
                } else if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace('/(patient)');
                }
              }}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            >
              <ArrowLeft size={22} color={mobileTheme.colors.navy} strokeWidth={2.2} />
            </Pressable>
          ) : null}
          <WellnestWordmark />
        </View>

        {showProfileAndPrivacy ? (
          <View style={styles.rightActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open profile settings"
              onPress={() => router.push('/profile')}
              style={({ pressed }) => [styles.profileBtn, pressed && styles.pressed]}
            >
              <Text style={styles.profileLabel}>Profile</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Offline and push notification privacy"
              onPress={() => router.push('/privacy')}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            >
              <Bell size={22} color={mobileTheme.colors.navy} strokeWidth={2} />
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: mobileTheme.colors.canvas,
    paddingHorizontal: mobileTheme.spacing.screenHorizontal,
    paddingBottom: 6,
  },
  row: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  profileBtn: {
    minHeight: mobileTheme.accessibility.minTouchTargetPx,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: mobileTheme.radii.pill,
  },
  profileLabel: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 14,
    color: mobileTheme.colors.navy,
  },
  iconBtn: {
    width: mobileTheme.accessibility.minTouchTargetPx,
    height: mobileTheme.accessibility.minTouchTargetPx,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: mobileTheme.radii.pill,
  },
  pressed: {
    opacity: 0.72,
  },
});
