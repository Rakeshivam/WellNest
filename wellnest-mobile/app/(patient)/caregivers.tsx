import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { PhoneCall, Users } from 'lucide-react-native';
import { useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { CaregiverScope } from '@wellnest/validation';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import {
  ActionListRow,
  PageIntro,
  WellnestButton,
  WellnestCard,
  WellnestInput,
  WellnestSwitchRow,
} from '@/components/ui/Controls';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { mobileApi } from '@/lib/api';
import {
  useCaregiverGrantsQuery,
  useEpisodeOverviewQuery,
  useMyEpisodesQuery,
  useSharedEpisodesQuery,
} from '@/lib/queries';
import { careMedia, mobileTheme } from '@/theme/tokens';

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function toggleScopeList(
  scopes: readonly string[],
  target: CaregiverScope,
  include: boolean,
): CaregiverScope[] {
  const valid = scopes.filter((s): s is CaregiverScope =>
    [
      'VIEW_PLAN',
      'VIEW_MEDICATIONS',
      'VIEW_TASKS',
      'COMPLETE_PATIENT_TASKS',
      'SUBMIT_QUESTIONS',
      'VIEW_APPOINTMENTS',
    ].includes(s),
  );
  const nextSet = new Set<CaregiverScope>(valid);
  if (include) {
    nextSet.add(target);
  } else {
    nextSet.delete(target);
  }
  // Always keep at least VIEW_PLAN when saving a grant update
  if (nextSet.size === 0) nextSet.add('VIEW_PLAN');
  return Array.from(nextSet);
}

/**
 * Clinical lead contact, caregiver sharing invitations, granular permission toggles
 * (View Plan, Tasks, Hide Meds), expiry extension, revocation, and shared-episodes switcher.
 */
export default function CareTeamAndCaregiverAccessScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { actor, selectedEpisodeId, setSelectedEpisodeId } = useMobileAuth();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [caregiverName, setCaregiverName] = useState('');
  const [caregiverContact, setCaregiverContact] = useState('');
  const [inviteViewPlan, setInviteViewPlan] = useState(true);
  const [inviteTasks, setInviteTasks] = useState(true);
  const [inviteHideMeds, setInviteHideMeds] = useState(true);
  const [expiryDays, setExpiryDays] = useState<7 | 14 | 30>(14);
  const [feedback, setFeedback] = useState<string | null>(null);

  const myEpisodesQuery = useMyEpisodesQuery(Boolean(actor));
  const sharedEpisodesQuery = useSharedEpisodesQuery(Boolean(actor));
  const grantsQuery = useCaregiverGrantsQuery(Boolean(actor));

  const primaryEpisodeId = selectedEpisodeId ?? myEpisodesQuery.data?.[0]?.episodeId ?? null;
  const overviewQuery = useEpisodeOverviewQuery(primaryEpisodeId);

  const leadClinician = overviewQuery.data?.leadClinicianName ?? 'Dr Meera Shah';
  const facilityName = overviewQuery.data?.facilityName ?? 'Lotus Clinic';
  const emergencyPhone = overviewQuery.data?.emergencyPhone ?? '108';

  const inviteMutation = useMutation({
    mutationFn: async () => {
      const scopes: CaregiverScope[] = [];
      if (inviteViewPlan) scopes.push('VIEW_PLAN', 'VIEW_APPOINTMENTS');
      if (inviteTasks) scopes.push('VIEW_TASKS', 'COMPLETE_PATIENT_TASKS');
      if (!inviteHideMeds) scopes.push('VIEW_MEDICATIONS');
      if (scopes.length === 0) scopes.push('VIEW_PLAN');

      const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await mobileApi.POST('/v1/caregivers/invitations', {
        body: {
          caregiverName: caregiverName.trim(),
          caregiverPhoneOrEmail: caregiverContact.trim(),
          scopes,
          expiresAt,
        },
      });
      if (error || !data) throw new Error('Check caregiver name and email/phone.');
      return data;
    },
    onSuccess: async (created) => {
      setCaregiverName('');
      setCaregiverContact('');
      setInviteOpen(false);
      setFeedback(`Invited ${created.caregiverName} with scoped time-bounded permissions.`);
      await queryClient.invalidateQueries({ queryKey: ['mobile-caregiver-grants'] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const updateGrantMutation = useMutation({
    mutationFn: async (params: {
      grantId: string;
      scopes?: CaregiverScope[];
      expiresAt?: string;
    }) => {
      const { error } = await mobileApi.PATCH('/v1/caregivers/grants/{id}', {
        params: { path: { id: params.grantId } },
        body: {
          scopes: params.scopes,
          expiresAt: params.expiresAt,
        },
      });
      if (error) throw new Error('Could not update caregiver permissions.');
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['mobile-caregiver-grants'] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const revokeGrantMutation = useMutation({
    mutationFn: async (grantId: string) => {
      const { error } = await mobileApi.DELETE('/v1/caregivers/grants/{id}', {
        params: { path: { id: grantId } },
      });
      if (error) throw new Error('Could not revoke caregiver grant.');
    },
    onSuccess: async () => {
      setFeedback('Caregiver access revoked immediately.');
      await queryClient.invalidateQueries({ queryKey: ['mobile-caregiver-grants'] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const activeGrants = (grantsQuery.data ?? []).filter((grant) => grant.active);
  const sharedEpisodes = sharedEpisodesQuery.data ?? [];

  return (
    <View style={styles.screen}>
      <WellnestHeader />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow="YOUR CIRCLE OF CARE"
          title="Caregiver access"
          subtitle="Share only what feels right."
        />

        <WellnestCard tone="white">
          <View style={styles.doctorProfile}>
            <Image
              source={careMedia.doctorPortrait}
              style={styles.doctorPortrait}
              accessibilityLabel={`${leadClinician} portrait`}
            />
            <View style={styles.doctorCopy}>
              <Text style={styles.doctorName}>{leadClinician}</Text>
              <Text style={styles.doctorMeta}>{`Lead clinician · ${facilityName}`}</Text>
            </View>
          </View>
          <WellnestButton
            label="Contact clinic"
            variant="outlined"
            onPress={() => void Linking.openURL(`tel:${emergencyPhone}`)}
          />
        </WellnestCard>

        <ActionListRow
          icon={<PhoneCall size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title="Emergency assistance"
          subtitle={`Call ${emergencyPhone} for emergencies`}
          onPress={() => void Linking.openURL(`tel:${emergencyPhone}`)}
        />

        <WellnestButton label="Invite a family caregiver" onPress={() => setInviteOpen(true)} />

        <Text style={styles.revokeNote}>
          Revoking takes effect immediately. Family members can no longer view hidden items or your care plan.
        </Text>

        {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}

        {activeGrants.length === 0 ? (
          <WellnestCard tone="white">
            <Text style={styles.emptyTitle}>No active family caregivers yet</Text>
            <Text style={styles.emptyMeta}>
              Invite a trusted family member and decide whether medicines should stay private.
            </Text>
          </WellnestCard>
        ) : (
          activeGrants.map((grant) => {
            const viewPlanEnabled = grant.scopes.includes('VIEW_PLAN');
            const tasksEnabled = grant.scopes.includes('VIEW_TASKS');
            const medsHidden = !grant.scopes.includes('VIEW_MEDICATIONS');

            return (
              <WellnestCard key={grant.id} tone="white">
                <View style={styles.caregiverIdentity}>
                  <View style={styles.initialsCircle}>
                    <Text style={styles.initialsText}>{getInitials(grant.caregiverName)}</Text>
                  </View>
                  <View style={styles.doctorCopy}>
                    <Text style={styles.caregiverName}>{grant.caregiverName}</Text>
                    <Text style={styles.caregiverMeta}>
                      {`${grant.caregiverContact} · Active access`}
                    </Text>
                  </View>
                </View>

                <WellnestSwitchRow
                  title="View Plan"
                  subtitle="Read discharge instructions"
                  value={viewPlanEnabled}
                  disabled={updateGrantMutation.isPending}
                  onValueChange={(next) =>
                    updateGrantMutation.mutate({
                      grantId: grant.id,
                      scopes: toggleScopeList(grant.scopes, 'VIEW_PLAN', next),
                    })
                  }
                />

                <WellnestSwitchRow
                  title="Tasks"
                  subtitle="Help with your daily care checklist"
                  value={tasksEnabled}
                  disabled={updateGrantMutation.isPending}
                  onValueChange={(next) =>
                    updateGrantMutation.mutate({
                      grantId: grant.id,
                      scopes: toggleScopeList(grant.scopes, 'VIEW_TASKS', next),
                    })
                  }
                />

                <WellnestSwitchRow
                  title="Hide Meds"
                  subtitle="Medicines stay private from this caregiver"
                  value={medsHidden}
                  disabled={updateGrantMutation.isPending}
                  onValueChange={(hideNext) =>
                    updateGrantMutation.mutate({
                      grantId: grant.id,
                      scopes: toggleScopeList(grant.scopes, 'VIEW_MEDICATIONS', !hideNext),
                    })
                  }
                />

                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    updateGrantMutation.mutate({
                      grantId: grant.id,
                      expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
                    })
                  }
                  style={styles.expiryBox}
                >
                  <Text style={styles.expiryLabel}>Access expires</Text>
                  <Text style={styles.expiryValue}>
                    {`${
                      grant.expiresAt
                        ? new Date(grant.expiresAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '14 days'
                    }  ·  Extend 14d`}
                  </Text>
                </Pressable>

                <WellnestButton
                  label="Revoke Access"
                  variant="dangerOutline"
                  disabled={revokeGrantMutation.isPending}
                  onPress={() => revokeGrantMutation.mutate(grant.id)}
                />
              </WellnestCard>
            );
          })
        )}

        {sharedEpisodes.length > 0 ? (
          <WellnestCard tone="mint">
            <Text style={styles.caregiverName}>Caring for Family (Shared with You)</Text>
            {sharedEpisodes.map((ep) => (
              <ActionListRow
                key={ep.episodeId}
                icon={<Users size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
                title={`${ep.facilityName} · ${ep.pathway}`}
                subtitle={`Granted: ${ep.grantedScopes.join(', ')}`}
                onPress={() => {
                  setSelectedEpisodeId(ep.episodeId);
                  router.push('/(patient)');
                }}
              />
            ))}
          </WellnestCard>
        ) : null}
      </ScrollView>

      <WellnestDialog
        visible={inviteOpen}
        title="Invite family caregiver"
        subtitle="Set exact scopes and expiry. You can change or revoke access anytime."
        primaryLabel={inviteMutation.isPending ? 'Inviting...' : 'Grant Scoped Access'}
        primaryDisabled={
          caregiverName.trim().length < 2 ||
          caregiverContact.trim().length < 5 ||
          inviteMutation.isPending
        }
        onPrimaryPress={() => inviteMutation.mutate()}
        secondaryLabel="Cancel"
        onSecondaryPress={() => setInviteOpen(false)}
        onRequestClose={() => setInviteOpen(false)}
      >
        <WellnestInput
          value={caregiverName}
          onChangeText={setCaregiverName}
          placeholder="Caregiver full name (e.g. Priya Sharma)"
          accessibilityLabel="Caregiver full name"
        />
        <WellnestInput
          value={caregiverContact}
          onChangeText={setCaregiverContact}
          autoCapitalize="none"
          placeholder="Phone or email (e.g. priya.sharma@wellnest.local)"
          accessibilityLabel="Caregiver phone or email"
        />

        <WellnestSwitchRow
          title="View Plan"
          subtitle="Read discharge & recovery instructions"
          value={inviteViewPlan}
          onValueChange={setInviteViewPlan}
        />
        <WellnestSwitchRow
          title="Tasks"
          subtitle="Assist with recovery tasks"
          value={inviteTasks}
          onValueChange={setInviteTasks}
        />
        <WellnestSwitchRow
          title="Hide Meds"
          subtitle="Keep medicine schedule private"
          value={inviteHideMeds}
          onValueChange={setInviteHideMeds}
        />

        <Text style={styles.expiryLabel}>Access duration</Text>
        <View style={styles.expiryChipRow}>
          {([7, 14, 30] as const).map((days) => (
            <Pressable
              key={days}
              onPress={() => setExpiryDays(days)}
              style={[styles.expiryChip, expiryDays === days && styles.expiryChipActive]}
            >
              <Text
                style={[styles.expiryChipText, expiryDays === days && styles.expiryChipTextActive]}
              >
                {`${days} days`}
              </Text>
            </Pressable>
          ))}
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
    paddingTop: 10,
    paddingBottom: 28,
    gap: 11,
  },
  doctorProfile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  doctorPortrait: {
    width: 50,
    height: 50,
    borderRadius: 12,
  },
  doctorCopy: {
    flex: 1,
    gap: 2,
  },
  doctorName: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 18,
    color: mobileTheme.colors.navy,
  },
  doctorMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  revokeNote: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
    color: mobileTheme.colors.textMuted,
  },
  feedbackText: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.teal,
  },
  emptyTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 16,
    color: mobileTheme.colors.navy,
  },
  emptyMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    color: mobileTheme.colors.textMuted,
  },
  caregiverIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 4,
  },
  initialsCircle: {
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: mobileTheme.colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 16,
    color: mobileTheme.colors.teal,
  },
  caregiverName: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 18,
    color: mobileTheme.colors.navy,
  },
  caregiverMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  expiryBox: {
    backgroundColor: mobileTheme.colors.canvas,
    borderRadius: 12,
    padding: 12,
    gap: 2,
  },
  expiryLabel: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 12,
    color: mobileTheme.colors.textMuted,
  },
  expiryValue: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 14,
    color: mobileTheme.colors.teal,
  },
  expiryChipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  expiryChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: mobileTheme.colors.borderStrong,
    backgroundColor: mobileTheme.colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expiryChipActive: {
    backgroundColor: mobileTheme.colors.navy,
    borderColor: mobileTheme.colors.navy,
  },
  expiryChipText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.navy,
  },
  expiryChipTextActive: {
    color: mobileTheme.colors.textInverse,
  },
});
