import { Square, Volume2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useMobileI18n } from '@/lib/i18n';
import { speakCareText, stopCareSpeech } from '@/lib/speech';
import { mobileTheme } from '@/theme/tokens';

/**
 * Accessible voice read-aloud trigger that speaks medicine or instruction text
 * in the currently selected language (pure English or pure Hindi).
 */
export function ListenButton({
  textToRead,
  compact = false,
}: {
  readonly textToRead: string;
  readonly compact?: boolean;
}) {
  const { lang, copy } = useMobileI18n();
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      stopCareSpeech();
    };
  }, []);

  const handlePress = () => {
    if (speaking) {
      stopCareSpeech();
      setSpeaking(false);
      return;
    }

    setSpeaking(true);
    const started = speakCareText(textToRead, lang, () => setSpeaking(false));
    if (!started) {
      setSpeaking(false);
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={speaking ? copy.common.stopAudio : copy.common.listen}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.pill,
        compact && styles.pillCompact,
        speaking && styles.pillActive,
        pressed && styles.pressed,
      ]}
    >
      {speaking ? (
        <Square size={14} color={mobileTheme.colors.textInverse} fill={mobileTheme.colors.textInverse} />
      ) : (
        <Volume2 size={15} color={mobileTheme.colors.teal} strokeWidth={2.2} />
      )}
      <Text style={[styles.label, speaking && styles.labelActive]}>
        {speaking ? copy.common.stopAudio : copy.common.listen}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: mobileTheme.radii.pill,
    borderWidth: 1,
    borderColor: mobileTheme.colors.mintBorder,
    backgroundColor: mobileTheme.colors.mint,
  },
  pillCompact: {
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillActive: {
    backgroundColor: mobileTheme.colors.navy,
    borderColor: mobileTheme.colors.navy,
  },
  label: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.teal,
  },
  labelActive: {
    color: mobileTheme.colors.textInverse,
  },
  pressed: {
    opacity: 0.78,
  },
});
