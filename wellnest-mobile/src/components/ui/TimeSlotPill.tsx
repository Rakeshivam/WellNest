import { Moon, Sun, Sunrise, Sunset, Utensils } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { getDayPartInfo, getMealTimingLabel, type MobileLanguage } from '@/lib/i18n';
import { mobileTheme } from '@/theme/tokens';

/**
 * Visual time-of-day badge showing Morning / Afternoon / Evening / Night with
 * an intuitive icon and meal timing guidance in the active language only.
 */
export function TimeSlotPill({
  hhmm,
  mealTiming,
  lang,
}: {
  readonly hhmm: string;
  readonly mealTiming?: string | null;
  readonly lang: MobileLanguage;
}) {
  const info = getDayPartInfo(hhmm, lang);
  const mealText = mealTiming ? getMealTimingLabel(mealTiming, lang) : null;

  const icon = (() => {
    switch (info.period) {
      case 'morning':
        return <Sunrise size={15} color="#B45309" strokeWidth={2.2} />;
      case 'afternoon':
        return <Sun size={15} color="#C2410C" strokeWidth={2.2} />;
      case 'evening':
        return <Sunset size={15} color="#0F766E" strokeWidth={2.2} />;
      case 'night':
        return <Moon size={15} color="#3730A3" strokeWidth={2.2} />;
    }
  })();

  const bgStyle =
    info.period === 'night'
      ? styles.nightBg
      : info.period === 'evening'
        ? styles.eveningBg
        : styles.dayBg;

  return (
    <View style={styles.row}>
      <View style={[styles.badge, bgStyle]}>
        {icon}
        <Text style={styles.label}>{`${info.label} · ${info.timeText}`}</Text>
      </View>
      {mealText ? (
        <View style={styles.mealBadge}>
          <Utensils size={13} color={mobileTheme.colors.teal} strokeWidth={2.2} />
          <Text style={styles.mealLabel}>{mealText}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: mobileTheme.radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
  },
  dayBg: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  eveningBg: {
    backgroundColor: mobileTheme.colors.mint,
    borderColor: mobileTheme.colors.mintBorder,
  },
  nightBg: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  label: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.navy,
  },
  mealBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: mobileTheme.radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: mobileTheme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
  },
  mealLabel: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 12,
    color: mobileTheme.colors.textBody,
  },
});
