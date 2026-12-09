import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { mobileTheme } from '@/theme/tokens';

/**
 * Pre-procedure readiness checklist vector graphic rendered for surgery preparation view.
 */
export function SurgeryIllustration() {
  return (
    <View accessibilityElementsHidden>
      <Svg width={108} height={106} viewBox="0 0 115 112" fill="none">
        <Rect x={8} y={6} width={99} height={100} rx={18} fill={mobileTheme.colors.navyGradientEnd} />
        <Rect x={24} y={20} width={67} height={74} rx={12} fill={mobileTheme.colors.canvas} />
        <Rect x={42} y={14} width={31} height={11} rx={5.5} fill={mobileTheme.colors.mint} />
        <Path
          d="M35 42H80M35 56H74M35 70H64"
          stroke={mobileTheme.colors.navy}
          strokeWidth={3}
          strokeLinecap="round"
        />
        <Circle cx={80} cy={72} r={16} fill={mobileTheme.colors.teal} />
        <Path
          d="M73.5 72L78 76.5L87 67.5"
          stroke={mobileTheme.colors.mint}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}
