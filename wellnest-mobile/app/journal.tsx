import { useFocusEffect } from 'expo-router';
import { Bookmark } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ActionListRow,
  PageIntro,
  WellnestButton,
  WellnestCard,
  WellnestInput,
} from '@/components/ui/Controls';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { getLocaleTag, useMobileI18n } from '@/lib/i18n';
import { type RecoveryJournalEntry } from '@/services/storage/companionStore';
import { expoCompanionStore } from '@/services/storage/expoStores';
import { mobileTheme } from '@/theme/tokens';

/**
 * Private recovery journal stored inside hardware-encrypted device storage.
 * Displays an honest empty state until the user records their own entries.
 */
export default function RecoveryJournalScreen() {
  const { lang, copy } = useMobileI18n();
  const localeTag = getLocaleTag(lang);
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

  const featuredEntry = entries[0] ?? null;
  const olderEntries = entries.length > 1 ? entries.slice(1) : [];

  const handleSaveEntry = async () => {
    const updated = await expoCompanionStore.addJournalEntry({
      dateLabel: new Date()
        .toLocaleDateString(localeTag, { day: '2-digit', month: 'short' })
        .toUpperCase(),
      dayNumberLabel: lang === 'hi' ? 'निजी नोट' : 'PRIVATE NOTE',
      title: titleInput.trim() || (lang === 'hi' ? 'दैनिक नोट' : 'Daily check-in'),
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
          eyebrow={copy.secondary.journalEyebrow}
          title={copy.secondary.journalScreenTitle}
          subtitle={copy.secondary.journalScreenSub}
        />

        {featuredEntry ? (
          <WellnestCard tone="white">
            <Text style={styles.entryEyebrow}>
              {`${featuredEntry.dateLabel}  ·  ${featuredEntry.dayNumberLabel}`}
            </Text>
            <Text style={styles.entryTitle}>{featuredEntry.title}</Text>
            <Text style={styles.entryNote}>{featuredEntry.note}</Text>
          </WellnestCard>
        ) : (
          <WellnestCard tone="mint">
            <Text style={styles.entryTitle}>{copy.secondary.journalEmptyTitle}</Text>
            <Text style={styles.entryNote}>{copy.secondary.journalEmptyBody}</Text>
          </WellnestCard>
        )}

        {olderEntries.map((entry) => (
          <ActionListRow
            key={entry.id}
            icon={<Bookmark size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
            title={`${entry.dateLabel} · ${entry.title}`}
            subtitle={entry.note}
            onPress={() => setSelectedEntry(entry)}
          />
        ))}

        <WellnestButton
          label={copy.secondary.addJournalBtn}
          onPress={() => setComposerOpen(true)}
        />
      </ScrollView>

      <WellnestDialog
        visible={composerOpen}
        title={copy.secondary.addJournalBtn}
        subtitle={copy.secondary.journalScreenSub}
        primaryLabel={copy.common.save}
        primaryDisabled={noteInput.trim().length < 3}
        onPrimaryPress={() => void handleSaveEntry()}
        secondaryLabel={copy.common.cancel}
        onSecondaryPress={() => setComposerOpen(false)}
        onRequestClose={() => setComposerOpen(false)}
      >
        <WellnestInput
          value={titleInput}
          onChangeText={setTitleInput}
          placeholder={lang === 'hi' ? 'शीर्षक (जैसे आज टहलना आसान रहा)' : 'Headline (e.g. Felt steady on walk)'}
          accessibilityLabel={lang === 'hi' ? 'नोट शीर्षक' : 'Journal headline'}
        />
        <WellnestInput
          value={noteInput}
          onChangeText={setNoteInput}
          multiline
          placeholder={lang === 'hi' ? 'आज कैसा महसूस हुआ लिखें...' : 'Write a short note on how you feel...'}
          accessibilityLabel={lang === 'hi' ? 'नोट विवरण' : 'Journal reflection text'}
        />
      </WellnestDialog>

      <WellnestDialog
        visible={Boolean(selectedEntry)}
        title={selectedEntry?.title ?? copy.secondary.journalScreenTitle}
        subtitle={
          selectedEntry ? `${selectedEntry.dateLabel} · ${selectedEntry.dayNumberLabel}` : undefined
        }
        primaryLabel={copy.common.done}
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
    fontSize: 18,
    color: mobileTheme.colors.navy,
  },
  entryNote: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: mobileTheme.colors.textBody,
  },
});
