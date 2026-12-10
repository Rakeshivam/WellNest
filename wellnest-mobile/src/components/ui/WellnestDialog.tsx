import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { mobileTheme } from '@/theme/tokens';
import { WellnestButton } from './Controls';

export interface WellnestDialogProps {
  readonly visible: boolean;
  readonly title: string;
  readonly subtitle?: string;
  readonly primaryLabel: string;
  readonly onPrimaryPress: () => void;
  readonly primaryDisabled?: boolean;
  readonly secondaryLabel?: string;
  readonly onSecondaryPress?: () => void;
  readonly onRequestClose: () => void;
  readonly children?: ReactNode;
}

/**
 * Accessible WellNest dialog modal for confirmations, clinical comparisons, and quick-entry forms.
 */
export function WellnestDialog({
  visible,
  title,
  subtitle,
  primaryLabel,
  onPrimaryPress,
  primaryDisabled = false,
  secondaryLabel,
  onSecondaryPress,
  onRequestClose,
  children,
}: WellnestDialogProps) {
  if (!visible) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType={Platform.OS === 'web' ? 'none' : 'fade'}
      onRequestClose={onRequestClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onRequestClose} />
        <View style={styles.sheet}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            {children}
            <View style={styles.actions}>
              <WellnestButton
                label={primaryLabel}
                onPress={onPrimaryPress}
                disabled={primaryDisabled}
              />
              {secondaryLabel && onSecondaryPress ? (
                <WellnestButton label={secondaryLabel} variant="outlined" onPress={onSecondaryPress} />
              ) : null}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(19, 38, 65, 0.52)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  sheet: {
    width: '100%',
    maxWidth: 370,
    maxHeight: '84%',
    backgroundColor: mobileTheme.colors.canvas,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
    padding: 20,
    elevation: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  scrollContent: {
    gap: 12,
  },
  title: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 22,
    lineHeight: 28,
    color: mobileTheme.colors.navy,
  },
  subtitle: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: mobileTheme.colors.textBody,
  },
  actions: {
    gap: 10,
    marginTop: 4,
  },
});
