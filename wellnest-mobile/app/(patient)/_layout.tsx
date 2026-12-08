import { Tabs } from 'expo-router';
import { wellnestColors } from '@wellnest/design-tokens';

export default function PatientTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: wellnestColors.surface.card },
        headerTintColor: wellnestColors.brand.primary,
        tabBarActiveTintColor: wellnestColors.brand.primary,
        tabBarInactiveTintColor: wellnestColors.text.muted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Care Plan' }} />
      <Tabs.Screen name="medications" options={{ title: 'Medicines' }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
      <Tabs.Screen name="caregivers" options={{ title: 'Caregivers' }} />
    </Tabs>
  );
}
