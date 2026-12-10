import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { mobileTheme } from '@/theme/tokens';

/**
 * Circular recovery adherence ring with navy track and mint completion arc.
 */
export function ProgressRing({
  percent,
  size = 84,
}: {
  readonly percent: number;
  readonly size?: number;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <View
      style={[styles.wrapper, { width: size, height: size }]}
      accessibilityLabel={`${clamped}% progress`}
    >
      <Svg width={size} height={size} style={styles.ringSvg}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={mobileTheme.colors.navyGradientEnd}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={mobileTheme.colors.mint}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          fill="none"
        />
      </Svg>
      <Text style={styles.percentText}>{`${clamped}%`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ringSvg: {
    transform: [{ rotate: '-90deg' }],
  },
  percentText: {
    position: 'absolute',
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 20,
    color: mobileTheme.colors.textInverse,
  },
});
