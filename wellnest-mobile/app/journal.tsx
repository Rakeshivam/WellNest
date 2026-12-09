import { useFocusEffect } from 'expo-router';
import { Bookmark } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ActionListRow,
  PageIntro,
  WellnestButton,
  WellnestCard,
  WellnestInput,
} from '@/components/ui/Controls';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { type RecoveryJournalEntry } from '@/services/storage/companionStore';
import { expoCompanionStore } from '@/services/storage/expoStores';
import { careMedia, mobileTheme } from '@/theme/tokens';

/**
 * Private recovery journal stored inside hardware-encrypted device storage.
 */
export default function RecoveryJournalScreen() {
  const [entries, setEntries] = useState<RecoveryJournalEntry[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<RecoveryJournalEntry | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [noteInput, setNoteInput] = useState('');

  useFocusEffect(
    useCallback(() => {
      void expoCompanionStore.getJournalEntries().then(setEntries);
    }, []),
  );

  const featuredEntry: RecoveryJournalEntry = entries[0] ?? {
    id: 'featured-baseline',
    dateLabel: 'TODAY',
    dayNumberLabel: 'DAY 08',
    title: 'A walk in the garden',
    note: 'The morning felt easier today. I took a short steady walk with family and sat outside for fresh air.',
    createdAtIso: new Date().toISOString(),
  };

  const olderEntries: RecoveryJournalEntry[] =
    entries.length > 1
      ? entries.slice(1)
      : [
          {
            id: 'prior-1',
            dateLabel: '11 JUNE',
            dayNumberLabel: 'DAY 07',
            title: 'One week home',
            note: 'I am noticing the little improvements each afternoon.',
            createdAtIso: new Date().toISOString(),
          },
        ];

  const handleSaveEntry = async () => {
    const updated = await expoCompanionStore.addJournalEntry({
      dateLabel: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }).toUpperCase(),
      dayNumberLabel: 'PRIVATE NOTE',
      title: titleInput.trim() || 'Daily check-in',
      note: noteInput.trim(),
    });
    setEntries(updated);
    setTitleInput('');
    setNoteInput('');
    setComposerOpen(false);
  };

  return (
    <View style={styles.screen}>
      <WellnestHeader showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow="JUST FOR YOU"
          title="Recovery journal"
          subtitle="A private place for the small wins."
        />

        <WellnestCard tone="white">
          <Text style={styles.entryEyebrow}>
            {`${featuredEntry.dateLabel}  /  ${featuredEntry.dayNumberLabel}`}
          </Text>
          <Text style={styles.entryTitle}>{featuredEntry.title}</Text>
          <Text style={styles.entryNote}>{featuredEntry.note}</Text>
          <Image
            source={careMedia.journalRecovery}
            style={styles.journalPhoto}
            resizeMode="cover"
            accessibilityLabel="Family recovery moment at home"
          />
        </WellnestCard>

        {olderEntries.map((entry) => (
          <ActionListRow
            key={entry.id}
            icon={<Bookmark size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
            title={`${entry.dateLabel} · ${entry.title}`}
            subtitle={entry.note}
            onPress={() => setSelectedEntry(entry)}
          />
        ))}

        <WellnestButton label="Add a journal entry" onPress={() => setComposerOpen(true)} />
      </ScrollView>

      <WellnestDialog
        visible={composerOpen}
        title="New journal entry"
        subtitle="Entries stay private inside this device’s encrypted storage."
        primaryLabel="Save reflection"
        primaryDisabled={noteInput.trim().length < 3}
        onPrimaryPress={() => void handleSaveEntry()}
        secondaryLabel="Cancel"
        onSecondaryPress={() => setComposerOpen(false)}
        onRequestClose={() => setComposerOpen(false)}
      >
        <WellnestInput
          value={titleInput}
          onChangeText={setTitleInput}
          placeholder="Headline (e.g. Afternoon walk felt steady)"
          accessibilityLabel="Journal headline"
        />
        <WellnestInput
          value={noteInput}
          onChangeText={setNoteInput}
          multiline
          placeholder="Write a short note on how today felt..."
          accessibilityLabel="Journal reflection text"
        />
      </WellnestDialog>

      <WellnestDialog
        visible={Boolean(selectedEntry)}
        title={selectedEntry?.title ?? 'Journal entry'}
        subtitle={
          selectedEntry ? `${selectedEntry.dateLabel} · ${selectedEntry.dayNumberLabel}` : undefined
        }
        primaryLabel="Done"
        onPrimaryPress={() => setSelectedEntry(null)}
        onRequestClose={() => setSelectedEntry(null)}
      >
        <Text style={styles.entryNote}>{selectedEntry?.note}</Text>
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
  entryEyebrow: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 1.3,
    color: mobileTheme.colors.teal,
  },
  entryTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 19,
    color: mobileTheme.colors.navy,
  },
  entryNote: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: mobileTheme.colors.textBody,
  },
  journalPhoto: {
    width: '100%',
    height: 140,
    borderRadius: mobileTheme.radii.md,
    marginTop: 4,
  },
});
