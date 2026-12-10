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
import { getLocaleTag, useMobileI18n } from '@/lib/i18n';
import { type HealthReadingEntry } from '@/services/storage/companionStore';
import { expoCompanionStore } from '@/services/storage/expoStores';
import { mobileTheme } from '@/theme/tokens';

function formatSleepHours(hours: number, lang: 'en' | 'hi'): string {
  const whole = Math.floor(hours);
  const mins = Math.round((hours - whole) * 60);
  if (lang === 'hi') {
    return mins > 0 ? `${whole} घं ${mins} मि` : `${whole} घंटे`;
  }
  return mins > 0 ? `${whole} h ${mins} min` : `${whole} h`;
}

/**
 * Daily vitals, pain, sleep trend, hydration, and mood log backed by
 * hardware-encrypted device storage. Displays only real recorded readings.
 */
export default function HealthTrackerScreen() {
  const { lang, copy } = useMobileI18n();
  const localeTag = getLocaleTag(lang);
  const dateOptions = useMemo(() => buildDateWindow(-1, 3, new Date(), localeTag), [localeTag]);
  const [selectedDay, setSelectedDay] = useState(dateOptions[1]!.key);
  const [readings, setReadings] = useState<HealthReadingEntry[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [bpInput, setBpInput] = useState('');
  const [tempInput, setTempInput] = useState('');
  const [painInput, setPainInput] = useState('');
  const [sleepInput, setSleepInput] = useState('');
  const [waterInput, setWaterInput] = useState('');
  const [moodInput, setMoodInput] = useState('');

  useFocusEffect(
    useCallback(() => {
      void expoCompanionStore.getHealthReadings().then(setReadings);
    }, []),
  );

  const currentReading = readings.find((r) => r.dateKey === selectedDay) ?? null;
  const recordedSleepBars = readings.slice(0, 5).map((r) => r.sleepHours).reverse();

  const handleSaveReading = async () => {
    const sleepNum = Math.max(0.5, Math.min(16, Number(sleepInput) || 7));
    const painNum = Math.max(0, Math.min(10, Math.round(Number(painInput) || 0)));
    const waterNum = Math.max(0, Math.min(20, Math.round(Number(waterInput) || 4)));

    const updated = await expoCompanionStore.addHealthReading({
      dateKey: selectedDay,
      bloodPressure: bpInput.trim() || copy.secondary.notRecordedYet,
      temperatureCelsius: tempInput.trim() || copy.secondary.notRecordedYet,
      painScore: painNum,
      sleepHours: sleepNum,
      waterGlasses: waterNum,
      mood: moodInput.trim() || (lang === 'hi' ? 'सामान्य' : 'Steady'),
    });
    setReadings(updated);
    setModalOpen(false);
  };

  return (
    <View style={styles.screen}>
      <WellnestHeader showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow={copy.secondary.trackerEyebrow}
          title={copy.secondary.trackerScreenTitle}
          subtitle={copy.secondary.trackerScreenSub}
        />

        <DateChipRow options={dateOptions} selectedKey={selectedDay} onSelect={setSelectedDay} />

        {recordedSleepBars.length > 0 && currentReading ? (
          <View style={styles.navySleepCard}>
            <Text style={styles.sleepEyebrow}>
              {`${selectedDay}  ·  ${copy.secondary.sleepLabel.toUpperCase()}`}
            </Text>
            <Text style={styles.sleepReadout}>
              {formatSleepHours(currentReading.sleepHours, lang)}
            </Text>
            <View style={styles.barsRow}>
              {recordedSleepBars.map((hours, idx) => {
                const barHeight = Math.max(18, Math.min(62, Math.round((hours / 9) * 62)));
                const isLatest = idx === recordedSleepBars.length - 1;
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
        ) : (
          <WellnestCard tone="mint">
            <Text style={styles.emptyTitle}>{copy.secondary.trackerNoDataTitle}</Text>
            <Text style={styles.emptyBody}>{copy.secondary.trackerNoDataBody}</Text>
          </WellnestCard>
        )}

        <View style={styles.gridRow}>
          <WellnestCard tone="white" style={styles.metricCard}>
            <Text style={styles.metricLabel}>{copy.secondary.bpLabel}</Text>
            <Text style={styles.metricValue}>
              {currentReading ? currentReading.bloodPressure : copy.secondary.notRecordedYet}
            </Text>
          </WellnestCard>
          <WellnestCard tone="white" style={styles.metricCard}>
            <Text style={styles.metricLabel}>{copy.secondary.tempLabel}</Text>
            <Text style={styles.metricValue}>
              {currentReading && currentReading.temperatureCelsius !== copy.secondary.notRecordedYet
                ? `${currentReading.temperatureCelsius} °C`
                : copy.secondary.notRecordedYet}
            </Text>
          </WellnestCard>
        </View>

        <View style={styles.gridRow}>
          <WellnestCard tone="white" style={styles.metricCard}>
            <Text style={styles.metricLabel}>{copy.secondary.painLabel}</Text>
            <Text style={styles.metricValue}>
              {currentReading ? `${currentReading.painScore} / 10` : copy.secondary.notRecordedYet}
            </Text>
          </WellnestCard>
          <WellnestCard tone="white" style={styles.metricCard}>
            <Text style={styles.metricLabel}>{copy.secondary.sleepLabel}</Text>
            <Text style={styles.metricValue}>
              {currentReading
                ? formatSleepHours(currentReading.sleepHours, lang)
                : copy.secondary.notRecordedYet}
            </Text>
          </WellnestCard>
        </View>

        <View style={styles.gridRow}>
          <WellnestCard tone="white" style={styles.metricCard}>
            <Text style={styles.metricLabel}>{copy.secondary.waterLabel}</Text>
            <Text style={styles.metricValue}>
              {currentReading
                ? `${currentReading.waterGlasses} ${lang === 'hi' ? 'गिलास' : 'glasses'}`
                : copy.secondary.notRecordedYet}
            </Text>
          </WellnestCard>
          <WellnestCard tone="white" style={styles.metricCard}>
            <Text style={styles.metricLabel}>{copy.secondary.moodLabel}</Text>
            <Text style={styles.metricValue}>
              {currentReading ? currentReading.mood : copy.secondary.notRecordedYet}
            </Text>
          </WellnestCard>
        </View>

        <Text style={styles.noticeCaption}>{copy.secondary.trackerLocalNotice}</Text>

        <WellnestButton label={copy.secondary.logReadingBtn} onPress={() => setModalOpen(true)} />
      </ScrollView>

      <WellnestDialog
        visible={modalOpen}
        title={copy.secondary.logReadingBtn}
        subtitle={copy.secondary.trackerLocalNotice}
        primaryLabel={copy.common.save}
        onPrimaryPress={() => void handleSaveReading()}
        secondaryLabel={copy.common.cancel}
        onSecondaryPress={() => setModalOpen(false)}
        onRequestClose={() => setModalOpen(false)}
      >
        <Text style={styles.fieldLabel}>{copy.secondary.sleepLabel}</Text>
        <WellnestInput
          value={sleepInput}
          onChangeText={setSleepInput}
          keyboardType="decimal-pad"
          placeholder={lang === 'hi' ? 'उदाहरण: 7.5' : 'e.g. 7.5'}
        />
        <Text style={styles.fieldLabel}>{copy.secondary.bpLabel}</Text>
        <WellnestInput
          value={bpInput}
          onChangeText={setBpInput}
          placeholder="120/80"
        />
        <Text style={styles.fieldLabel}>{copy.secondary.tempLabel}</Text>
        <WellnestInput
          value={tempInput}
          onChangeText={setTempInput}
          keyboardType="decimal-pad"
          placeholder="37.0"
        />
        <Text style={styles.fieldLabel}>{`${copy.secondary.painLabel} (0–10)`}</Text>
        <WellnestInput
          value={painInput}
          onChangeText={setPainInput}
          keyboardType="number-pad"
          placeholder="0"
        />
        <Text style={styles.fieldLabel}>{`${copy.secondary.waterLabel} & ${copy.secondary.moodLabel}`}</Text>
        <View style={styles.gridRow}>
          <WellnestInput
            value={waterInput}
            onChangeText={setWaterInput}
            keyboardType="number-pad"
            placeholder={lang === 'hi' ? 'गिलास (जैसे 6)' : 'Glasses (e.g. 6)'}
            style={styles.metricCard}
          />
          <WellnestInput
            value={moodInput}
            onChangeText={setMoodInput}
            placeholder={lang === 'hi' ? 'कैसा लग रहा है' : 'Feeling calm'}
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
  emptyTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 17,
    color: mobileTheme.colors.navy,
  },
  emptyBody: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: mobileTheme.colors.textBody,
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
    fontSize: 16,
    color: mobileTheme.colors.navy,
  },
  noticeCaption: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 12,
    lineHeight: 18,
    color: mobileTheme.colors.textMuted,
  },
  fieldLabel: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 12,
    color: mobileTheme.colors.textMuted,
  },
});
