import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { mobileTheme } from '@/theme/tokens';

/**
 * WellNest protective shield, leaf-cross, and cradle emblem rendered via crisp vectors.
 */
export function WellnestBrandMark({ size = 1 }: { size?: number }) {
  const width = 32 * size;
  const height = 36 * size;

  return (
    <View style={{ width, height }} accessibilityElementsHidden>
      <Svg width={width} height={height} viewBox="0 0 32 36" fill="none">
        <G transform="translate(2.5, 7.5)">
          <Path
            d="M1.5 1.5V11.5C1.5 17.5 6 22.5 13.5 25.5C21 22.5 25.5 17.5 25.5 11.5V1.5"
            stroke={mobileTheme.colors.teal}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </G>
        <G transform="translate(8, 3)">
          <Path
            d="M14 0C6 0.5 0 5 0 11.5C0 16 3.5 19 8 19C15.5 19 18 10 14 0ZM6.5 6V9.5H3V12.5H6.5V16H9.5V12.5H13V9.5H9.5V6H6.5Z"
            fill={mobileTheme.colors.teal}
            fillRule="evenodd"
            clipRule="evenodd"
          />
        </G>
        <G transform="translate(8.75, 22.75)">
          <Path
            d="M1.25 1.25C4.75 4.25 9.75 4.25 13.25 1.25"
            stroke={mobileTheme.colors.teal}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        </G>
      </Svg>
    </View>
  );
}

export function WellnestWordmark({ showBadge = false }: { showBadge?: boolean }) {
  return (
    <View style={styles.row}>
      <WellnestBrandMark />
      <Text style={styles.wordmark}>WellNest</Text>
      {showBadge ? (
        <View style={styles.offlineTag}>
          <Text style={styles.offlineTagText}>SAFE CARE</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wordmark: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 24,
    lineHeight: 29,
    color: mobileTheme.colors.navy,
  },
  offlineTag: {
    backgroundColor: mobileTheme.colors.mint,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  offlineTagText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: mobileTheme.colors.teal,
  },
});
