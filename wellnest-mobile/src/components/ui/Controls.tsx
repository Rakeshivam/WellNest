import { Check, ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';
import { mobileTheme } from '@/theme/tokens';

export function PageIntro({
  eyebrow,
  title,
  subtitle,
}: {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle?: string;
}) {
  return (
    <View style={styles.introBlock}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.pageTitle}>{title}</Text>
      {subtitle ? <Text style={styles.pageSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function WellnestCard({
  children,
  tone = 'white',
  style,
}: {
  readonly children: ReactNode;
  readonly tone?: 'white' | 'mint' | 'peach' | 'navy';
  readonly style?: ViewStyle;
}) {
  return (
    <View
      style={[
        styles.cardBase,
        tone === 'white' && styles.cardWhite,
        tone === 'mint' && styles.cardMint,
        tone === 'peach' && styles.cardPeach,
        tone === 'navy' && styles.cardNavy,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function WellnestButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  accessibilityLabel,
}: {
  readonly label: string;
  readonly onPress: () => void;
  readonly variant?: 'primary' | 'outlined' | 'mint' | 'peach' | 'dangerOutline';
  readonly disabled?: boolean;
  readonly accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.buttonBase,
        variant === 'primary' && styles.btnPrimary,
        variant === 'outlined' && styles.btnOutlined,
        variant === 'mint' && styles.btnMint,
        variant === 'peach' && styles.btnPeach,
        variant === 'dangerOutline' && styles.btnDangerOutline,
        disabled && styles.btnDisabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Text
        style={[
          styles.buttonTextBase,
          variant === 'primary' && styles.btnTextInverse,
          variant === 'outlined' && styles.btnTextTeal,
          variant === 'mint' && styles.btnTextNavy,
          variant === 'peach' && styles.btnTextNavy,
          variant === 'dangerOutline' && styles.btnTextCrimson,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function WellnestSwitchRow({
  title,
  subtitle,
  value,
  onValueChange,
  disabled = false,
}: {
  readonly title: string;
  readonly subtitle: string;
  readonly value: boolean;
  readonly onValueChange: (next: boolean) => void;
  readonly disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={`${title}: ${subtitle}`}
      onPress={() => {
        if (!disabled) onValueChange(!value);
      }}
      style={styles.switchRow}
    >
      <View style={styles.switchCopy}>
        <Text style={styles.switchTitle}>{title}</Text>
        <Text style={styles.switchSubtitle}>{subtitle}</Text>
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
        trackColor={{
          false: mobileTheme.colors.switchOffTrack,
          true: mobileTheme.colors.teal,
        }}
        thumbColor={mobileTheme.colors.surfaceCard}
      />
    </Pressable>
  );
}

export function WellnestCheckboxRow({
  title,
  subtitle,
  checked,
  onToggle,
  disabled = false,
}: {
  readonly title: string;
  readonly subtitle: string;
  readonly checked: boolean;
  readonly onToggle: () => void;
  readonly disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      onPress={() => {
        if (!disabled) onToggle();
      }}
      style={({ pressed }) => [styles.checkboxRow, pressed && !disabled && styles.pressed]}
    >
      <View style={[styles.checkboxBox, checked && styles.checkboxBoxChecked]}>
        {checked ? <Check size={16} color={mobileTheme.colors.textInverse} strokeWidth={2.6} /> : null}
      </View>
      <View style={styles.checkboxCopy}>
        <Text style={[styles.switchTitle, checked && styles.strikeTitle]}>{title}</Text>
        <Text style={styles.switchSubtitle}>{subtitle}</Text>
      </View>
    </Pressable>
  );
}

export function DateChipRow<T extends string>({
  options,
  selectedKey,
  onSelect,
}: {
  readonly options: ReadonlyArray<{ key: T; label: string }>;
  readonly selectedKey: T;
  readonly onSelect: (key: T) => void;
}) {
  return (
    <View style={styles.dateSelector}>
      {options.map((option) => {
        const active = option.key === selectedKey;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(option.key)}
            style={({ pressed }) => [
              styles.datePill,
              active && styles.datePillActive,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.datePillText, active && styles.datePillTextActive]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function WellnestInput({
  multiline = false,
  style,
  ...rest
}: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={mobileTheme.colors.textMuted}
      multiline={multiline}
      style={[
        styles.inputBase,
        multiline && styles.inputMultiline,
        style,
      ]}
      {...rest}
    />
  );
}

export function ActionListRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  readonly icon: ReactNode;
  readonly title: string;
  readonly subtitle: string;
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
    >
      <View style={styles.actionIconCircle}>{icon}</View>
      <View style={styles.actionCopy}>
        <Text style={styles.switchTitle}>{title}</Text>
        <Text style={styles.switchSubtitle}>{subtitle}</Text>
      </View>
      <ChevronRight size={20} color={mobileTheme.colors.teal} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  introBlock: {
    gap: 3,
  },
  eyebrow: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 17,
    letterSpacing: 0.7,
    color: mobileTheme.colors.teal,
  },
  pageTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 28,
    lineHeight: 35,
    color: mobileTheme.colors.navy,
  },
  pageSubtitle: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 15,
    lineHeight: 21,
    color: mobileTheme.colors.textBody,
  },
  cardBase: {
    borderRadius: mobileTheme.radii.lg,
    padding: mobileTheme.spacing.cardPadding,
    gap: 10,
  },
  cardWhite: {
    backgroundColor: mobileTheme.colors.surfaceCard,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
  },
  cardMint: {
    backgroundColor: mobileTheme.colors.mint,
  },
  cardPeach: {
    backgroundColor: mobileTheme.colors.peach,
  },
  cardNavy: {
    backgroundColor: mobileTheme.colors.navy,
  },
  buttonBase: {
    minHeight: mobileTheme.accessibility.minTouchTargetPx,
    borderRadius: mobileTheme.radii.pill,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: {
    backgroundColor: mobileTheme.colors.teal,
  },
  btnOutlined: {
    backgroundColor: mobileTheme.colors.surfaceCard,
    borderWidth: 1.5,
    borderColor: mobileTheme.colors.teal,
  },
  btnMint: {
    backgroundColor: mobileTheme.colors.mint,
  },
  btnPeach: {
    backgroundColor: mobileTheme.colors.peachButton,
  },
  btnDangerOutline: {
    backgroundColor: mobileTheme.colors.surfaceCard,
    borderWidth: 1.5,
    borderColor: mobileTheme.colors.crimson,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  buttonTextBase: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 20,
    textAlign: 'center',
  },
  btnTextInverse: {
    color: mobileTheme.colors.textInverse,
  },
  btnTextTeal: {
    color: mobileTheme.colors.teal,
  },
  btnTextNavy: {
    color: mobileTheme.colors.navy,
  },
  btnTextCrimson: {
    color: mobileTheme.colors.crimson,
  },
  switchRow: {
    minHeight: mobileTheme.accessibility.minTouchTargetPx,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchCopy: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 20,
    color: mobileTheme.colors.navy,
  },
  switchSubtitle: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 18,
    color: mobileTheme.colors.textMuted,
  },
  checkboxRow: {
    minHeight: mobileTheme.accessibility.minTouchTargetPx,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  checkboxBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: mobileTheme.colors.teal,
    backgroundColor: mobileTheme.colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: mobileTheme.colors.teal,
  },
  checkboxCopy: {
    flex: 1,
    gap: 2,
  },
  strikeTitle: {
    textDecorationLine: 'line-through',
    color: mobileTheme.colors.textMuted,
  },
  dateSelector: {
    flexDirection: 'row',
    gap: 8,
  },
  datePill: {
    flex: 1,
    minHeight: mobileTheme.accessibility.minTouchTargetPx,
    borderRadius: mobileTheme.radii.lg,
    backgroundColor: mobileTheme.colors.surfaceCard,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  datePillActive: {
    backgroundColor: mobileTheme.colors.navy,
    borderColor: mobileTheme.colors.navy,
  },
  datePillText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.navy,
  },
  datePillTextActive: {
    color: mobileTheme.colors.textInverse,
  },
  actionRow: {
    minHeight: 56,
    backgroundColor: mobileTheme.colors.surfaceCard,
    borderRadius: mobileTheme.radii.lg,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: mobileTheme.colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCopy: {
    flex: 1,
    gap: 1,
  },
  inputBase: {
    minWidth: 0,
    minHeight: mobileTheme.accessibility.minTouchTargetPx,
    backgroundColor: mobileTheme.colors.surfaceCard,
    borderWidth: 1,
    borderColor: mobileTheme.colors.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 15,
    color: mobileTheme.colors.navy,
  },
  inputMultiline: {
    minHeight: 92,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  pressed: {
    opacity: 0.78,
  },
});
