import { useRouter } from 'expo-router';
import { ArrowLeft, Bell, Globe } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMobileI18n } from '@/lib/i18n';
import { mobileTheme } from '@/theme/tokens';
import { WellnestWordmark } from './BrandMark';

export interface WellnestHeaderProps {
  readonly showBack?: boolean;
  readonly showProfileAndPrivacy?: boolean;
  readonly showLanguageToggle?: boolean;
  readonly onBackPress?: () => void;
}

/**
 * Primary mobile top bar with optional back navigation, pure EN/HI language toggle,
 * Profile link, and privacy status trigger.
 */
export function WellnestHeader({
  showBack = false,
  showProfileAndPrivacy = false,
  showLanguageToggle = true,
  onBackPress,
}: WellnestHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { copy, toggleLanguage } = useMobileI18n();

  return (
    <View style={[styles.wrapper, { paddingTop: Math.max(insets.top, 8) }]}>
      <View style={styles.row}>
        <View style={styles.left}>
          {showBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.common.back}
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

        <View style={styles.rightActions}>
          {showLanguageToggle ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.common.switchLanguageLabel}
              onPress={() => void toggleLanguage()}
              style={({ pressed }) => [styles.langBtn, pressed && styles.pressed]}
            >
              <Globe size={14} color={mobileTheme.colors.teal} strokeWidth={2.2} />
              <Text style={styles.langLabel}>{copy.common.toggleToLangText}</Text>
            </Pressable>
          ) : null}

          {showProfileAndPrivacy ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy.common.profile}
                onPress={() => router.push('/profile')}
                style={({ pressed }) => [styles.profileBtn, pressed && styles.pressed]}
              >
                <Text style={styles.profileLabel}>{copy.common.profile}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy.secondary.privacyOfflineTitle}
                onPress={() => router.push('/privacy')}
                style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
              >
                <Bell size={22} color={mobileTheme.colors.navy} strokeWidth={2} />
              </Pressable>
            </>
          ) : null}
        </View>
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
    gap: 6,
    flexShrink: 1,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  langBtn: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    borderRadius: mobileTheme.radii.pill,
    borderWidth: 1,
    borderColor: mobileTheme.colors.mintBorder,
    backgroundColor: mobileTheme.colors.mint,
  },
  langLabel: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 12,
    color: mobileTheme.colors.teal,
  },
  profileBtn: {
    minHeight: mobileTheme.accessibility.minTouchTargetPx,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    borderRadius: mobileTheme.radii.pill,
  },
  profileLabel: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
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
