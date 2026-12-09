import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  DateChipRow,
  PageIntro,
  WellnestButton,
  WellnestCard,
  WellnestInput,
} from '@/components/ui/Controls';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { buildDateWindow } from '@/lib/dateUtils';
import { type HealthReadingEntry } from '@/services/storage/companionStore';
import { expoCompanionStore } from '@/services/storage/expoStores';
import { mobileTheme } from '@/theme/tokens';

function formatSleepHours(hours: number): string {
  const whole = Math.floor(hours);
  const mins = Math.round((hours - whole) * 60);
  return mins > 0 ? `${whole} h ${mins} min` : `${whole} h`;
}

/**
 * Daily vitals, pain, sleep trend, hydration, and mood log backed by
 * hardware-encrypted device storage.
 */
export default function HealthTrackerScreen() {
  const dateOptions = useMemo(() => buildDateWindow(-1, 3), []);
  const [selectedDay, setSelectedDay] = useState(dateOptions[1]!.key);
  const [readings, setReadings] = useState<HealthReadingEntry[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [bpInput, setBpInput] = useState('118/76 mmHg');
  const [tempInput, setTempInput] = useState('36.8');
  const [painInput, setPainInput] = useState('3');
  const [sleepInput, setSleepInput] = useState('7.75');
  const [waterInput, setWaterInput] = useState('6');
  const [moodInput, setMoodInput] = useState('Calm');

  useFocusEffect(
    useCallback(() => {
      void expoCompanionStore.getHealthReadings().then(setReadings);
    }, []),
  );

  const currentReading =
    readings.find((r) => r.dateKey === selectedDay) ?? readings[0] ?? {
      id: 'baseline',
      dateKey: selectedDay,
      bloodPressure: '118/76 mmHg',
      temperatureCelsius: '36.8',
      painScore: 3,
      sleepHours: 7.33,
      waterGlasses: 5,
      mood: 'Calm',
      recordedAtIso: new Date().toISOString(),
    };

  const recentSleepBars = [
    ...readings.slice(0, 5).map((r) => r.sleepHours).reverse(),
  ];
  while (recentSleepBars.length < 5) {
    recentSleepBars.unshift(5.8 + recentSleepBars.length * 0.45);
  }

  const handleSaveReading = async () => {
    const sleepNum = Math.max(0.5, Math.min(16, Number(sleepInput) || 7.5));
    const painNum = Math.max(0, Math.min(10, Math.round(Number(painInput) || 0)));
    const waterNum = Math.max(0, Math.min(20, Math.round(Number(waterInput) || 5)));

    const updated = await expoCompanionStore.addHealthReading({
      dateKey: selectedDay,
      bloodPressure: bpInput.trim() || '118/76 mmHg',
      temperatureCelsius: tempInput.trim() || '36.8',
      painScore: painNum,
      sleepHours: sleepNum,
      waterGlasses: waterNum,
      mood: moodInput.trim() || 'Calm',
    });
    setReadings(updated);
    setModalOpen(false);
  };

  return (
    <View style={styles.screen}>
      <WellnestHeader showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow="YOUR WELLBEING"
          title="Health tracker"
          subtitle="A record to share with your care team."
        />

        <DateChipRow options={dateOptions} selectedKey={selectedDay} onSelect={setSelectedDay} />

        <View style={styles.navySleepCard}>
          <Text style={styles.sleepEyebrow}>{`${selectedDay}  /  SLEEP TREND`}</Text>
          <Text style={styles.sleepReadout}>{formatSleepHours(currentReading.sleepHours)}</Text>
          <View style={styles.barsRow}>
            {recentSleepBars.map((hours, idx) => {
              const barHeight = Math.max(18, Math.min(62, Math.round((hours / 9) * 62)));
              const isLatest = idx === recentSleepBars.length - 1;
              return (
                <View
                  key={`sleep-bar-${idx}`}
                  style={[
                    styles.sleepBar,
                    {
                      height: barHeight,
                      backgroundColor: isLatest
                        ? mobileTheme.colors.mint
                        : 'rgba(217, 242, 229, 0.36)',
                    },
                  ]}
                />
              );
            })}
          </View>
        </View>

        <View style={styles.gridRow}>
          <WellnestCard tone="white" style={styles.metricCard}>
            <Text style={styles.metricLabel}>Blood pressure</Text>
            <Text style={styles.metricValue}>{currentReading.bloodPressure}</Text>
          </WellnestCard>
          <WellnestCard tone="white" style={styles.metricCard}>
            <Text style={styles.metricLabel}>Temperature</Text>
            <Text style={styles.metricValue}>{`${currentReading.temperatureCelsius} °C`}</Text>
          </WellnestCard>
        </View>

        <View style={styles.gridRow}>
          <WellnestCard tone="white" style={styles.metricCard}>
            <Text style={styles.metricLabel}>Pain</Text>
            <Text style={styles.metricValue}>{`${currentReading.painScore} / 10`}</Text>
          </WellnestCard>
          <WellnestCard tone="white" style={styles.metricCard}>
            <Text style={styles.metricLabel}>Sleep</Text>
            <Text style={styles.metricValue}>{formatSleepHours(currentReading.sleepHours)}</Text>
          </WellnestCard>
        </View>

        <View style={styles.gridRow}>
          <WellnestCard tone="white" style={styles.metricCard}>
            <Text style={styles.metricLabel}>Water</Text>
            <Text style={styles.metricValue}>{`${currentReading.waterGlasses} glasses`}</Text>
          </WellnestCard>
          <WellnestCard tone="white" style={styles.metricCard}>
            <Text style={styles.metricLabel}>Mood</Text>
            <Text style={styles.metricValue}>{currentReading.mood}</Text>
          </WellnestCard>
        </View>

        <WellnestButton label="Log a reading" onPress={() => setModalOpen(true)} />
      </ScrollView>

      <WellnestDialog
        visible={modalOpen}
        title="Log health reading"
        subtitle="Saved privately inside this device’s encrypted storage."
        primaryLabel={`Save ${sleepInput || '7.75'} h reading`}
        onPrimaryPress={() => void handleSaveReading()}
        secondaryLabel="Cancel"
        onSecondaryPress={() => setModalOpen(false)}
        onRequestClose={() => setModalOpen(false)}
      >
        <Text style={styles.fieldLabel}>Sleep duration (hours)</Text>
        <WellnestInput
          value={sleepInput}
          onChangeText={setSleepInput}
          keyboardType="decimal-pad"
        />
        <Text style={styles.fieldLabel}>Blood pressure</Text>
        <WellnestInput value={bpInput} onChangeText={setBpInput} />
        <Text style={styles.fieldLabel}>Temperature (°C)</Text>
        <WellnestInput
          value={tempInput}
          onChangeText={setTempInput}
          keyboardType="decimal-pad"
        />
        <Text style={styles.fieldLabel}>Pain score (0–10)</Text>
        <WellnestInput
          value={painInput}
          onChangeText={setPainInput}
          keyboardType="number-pad"
        />
        <Text style={styles.fieldLabel}>Water glasses & Mood</Text>
        <View style={styles.gridRow}>
          <WellnestInput
            value={waterInput}
            onChangeText={setWaterInput}
            keyboardType="number-pad"
            style={styles.metricCard}
          />
          <WellnestInput
            value={moodInput}
            onChangeText={setMoodInput}
            style={styles.metricCard}
          />
        </View>
      </WellnestDialog>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: mobileTheme.colors.canvas,
  },
  scrollContent: {
    paddingHorizontal: mobileTheme.spacing.screenHorizontal,
    paddingTop: 8,
    paddingBottom: 32,
    gap: 11,
  },
  navySleepCard: {
    backgroundColor: mobileTheme.colors.navy,
    borderRadius: mobileTheme.radii.lg,
    padding: 16,
    gap: 8,
  },
  sleepEyebrow: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: mobileTheme.colors.mint,
  },
  sleepReadout: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 26,
    color: mobileTheme.colors.textInverse,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    height: 64,
    paddingTop: 4,
  },
  sleepBar: {
    flex: 1,
    borderRadius: 8,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metricCard: {
    flex: 1,
    gap: 3,
    paddingVertical: 14,
  },
  metricLabel: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 12,
    color: mobileTheme.colors.textMuted,
  },
  metricValue: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 17,
    color: mobileTheme.colors.navy,
  },
  fieldLabel: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 12,
    color: mobileTheme.colors.textMuted,
  },
});
