import { Tabs } from 'expo-router';
import { AlarmClock, List, Users } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WellnestBrandMark } from '@/components/ui/BrandMark';
import { mobileTheme } from '@/theme/tokens';

function TabIconBadge({ focused, children }: { focused: boolean; children: React.ReactNode }) {
  return <View style={[styles.iconPill, focused && styles.iconPillActive]}>{children}</View>;
}

export default function PatientTabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: mobileTheme.colors.navy,
        tabBarInactiveTintColor: mobileTheme.colors.teal,
        tabBarStyle: {
          backgroundColor: mobileTheme.colors.surfaceCard,
          borderTopColor: mobileTheme.colors.border,
          borderTopWidth: 1,
          height: 68 + bottomPad,
          paddingTop: 8,
          paddingBottom: bottomPad,
        },
        tabBarLabelStyle: {
          fontFamily: mobileTheme.fonts.bodySemiBold,
          fontSize: 12,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => (
            <TabIconBadge focused={focused}>
              <WellnestBrandMark size={0.62} />
            </TabIconBadge>
          ),
        }}
      />
      <Tabs.Screen
        name="medications"
        options={{
          title: 'Meds',
          tabBarIcon: ({ focused }) => (
            <TabIconBadge focused={focused}>
              <AlarmClock size={21} color={mobileTheme.colors.teal} strokeWidth={2.2} />
            </TabIconBadge>
          ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: 'Tasks',
          tabBarIcon: ({ focused }) => (
            <TabIconBadge focused={focused}>
              <List size={22} color={mobileTheme.colors.teal} strokeWidth={2.2} />
            </TabIconBadge>
          ),
        }}
      />
      <Tabs.Screen
        name="caregivers"
        options={{
          title: 'Care',
          tabBarIcon: ({ focused }) => (
            <TabIconBadge focused={focused}>
              <Users size={21} color={mobileTheme.colors.teal} strokeWidth={2.2} />
            </TabIconBadge>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    width: 56,
    height: 30,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: mobileTheme.colors.mint,
  },
});
