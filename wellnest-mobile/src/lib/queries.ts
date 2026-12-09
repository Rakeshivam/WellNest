import { useQuery } from '@tanstack/react-query';
import type { paths } from '@wellnest/contracts';
import { mobileApi } from '@/lib/api';
import { type CachedCarePlanSnapshot } from '@/services/storage/encryptedPlanCache';
import { expoEncryptedPlanCache } from '@/services/storage/expoStores';

export class ForbiddenScopeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ForbiddenScopeError';
  }
}

export function useInvitePreviewQuery(code: string) {
  const normalized = code.trim().toUpperCase();
  return useQuery({
    queryKey: ['mobile-invite-preview', normalized],
    enabled: normalized.length >= 6,
    retry: false,
    queryFn: async () => {
      const { data, error } = await mobileApi.GET('/v1/invitations/preview/{code}', {
        params: { path: { code: normalized } },
      });
      if (error || !data) throw new Error('Invitation code not found or expired.');
      return data;
    },
  });
}

export function useMyEpisodesQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['mobile-my-episodes'],
    enabled,
    queryFn: async () => {
      const { data, error } = await mobileApi.GET('/v1/me/episodes');
      if (error || !data) throw new Error('Could not load hospital care episodes.');
      return data.episodes;
    },
  });
}

export function useSharedEpisodesQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['mobile-shared-episodes'],
    enabled,
    queryFn: async () => {
      const { data, error } = await mobileApi.GET('/v1/me/shared-episodes');
      if (error || !data) throw new Error('Could not load caregiver shared episodes.');
      return data.sharedEpisodes;
    },
  });
}

export function useEpisodeOverviewQuery(episodeId: string | null) {
  return useQuery({
    queryKey: ['mobile-episode-overview', episodeId],
    enabled: Boolean(episodeId),
    queryFn: async () => {
      const { data, error } = await mobileApi.GET('/v1/episodes/{id}', {
        params: { path: { id: episodeId! } },
      });
      if (error || !data) throw new Error('Could not load episode overview.');
      return data;
    },
  });
}

export type CarePlanLiveData =
  paths['/v1/episodes/{id}/care-plan']['get']['responses'][200]['content']['application/json'];

export interface OfflineAwareCarePlanResult {
  readonly source: 'LIVE' | 'OFFLINE_CACHE';
  readonly cachedSnapshot: CachedCarePlanSnapshot | null;
  readonly liveData: CarePlanLiveData | null;
}

export function useEpisodeCarePlanQuery(episodeId: string | null) {
  return useQuery({
    queryKey: ['mobile-episode-care-plan', episodeId],
    enabled: Boolean(episodeId),
    retry: false,
    queryFn: async (): Promise<OfflineAwareCarePlanResult> => {
      try {
        const { data, error } = await mobileApi.GET('/v1/episodes/{id}/care-plan', {
          params: { path: { id: episodeId! } },
        });
        if (error || !data) {
          throw new Error('Network or server failure while loading care plan.');
        }

        if (
          data.hasPublishedPlan &&
          data.currentVersion &&
          data.currentVersion.verificationState === 'CLINICIAN_CONFIRMED'
        ) {
          const nextFollowUp = data.followUps[0];
          await expoEncryptedPlanCache.saveConfirmedPlan({
            episodeId: data.episode.episodeId,
            planVersionId: data.currentVersion.id,
            versionNumber: data.currentVersion.versionNumber,
            verificationState: 'CLINICIAN_CONFIRMED',
            reasonForVisitApproved: data.currentVersion.reasonForVisitApproved,
            emergencyPhone: data.episode.emergencyPhone,
            facilityName: data.episode.facilityName,
            authorName: data.currentVersion.authorName,
            publishedAtIso: data.currentVersion.publishedAt,
            instructions: data.instructions.map((item) => ({
              category: item.category,
              approvedText: item.approvedText,
            })),
            followUpSummary: nextFollowUp
              ? `${nextFollowUp.providerRef} · ${nextFollowUp.locationText}`
              : null,
          });
        }

        return {
          source: 'LIVE',
          cachedSnapshot: await expoEncryptedPlanCache.getConfirmedPlan(episodeId!),
          liveData: data,
        };
      } catch (err) {
        const cached = await expoEncryptedPlanCache.getConfirmedPlan(episodeId!);
        if (cached) {
          return {
            source: 'OFFLINE_CACHE',
            cachedSnapshot: cached,
            liveData: null,
          };
        }
        throw err instanceof Error ? err : new Error('Could not load care plan.');
      }
    },
  });
}

export function useEpisodeVersionDiffQuery(episodeId: string | null) {
  return useQuery({
    queryKey: ['mobile-episode-diff', episodeId],
    enabled: Boolean(episodeId),
    queryFn: async () => {
      const { data, error } = await mobileApi.GET('/v1/episodes/{id}/care-plan/versions/diff', {
        params: { path: { id: episodeId! } },
      });
      if (error || !data) throw new Error('Could not load plan version comparison.');
      return data;
    },
  });
}

export function useEpisodeMedicationsQuery(episodeId: string | null) {
  return useQuery({
    queryKey: ['mobile-episode-medications', episodeId],
    enabled: Boolean(episodeId),
    retry: false,
    queryFn: async () => {
      const { data, error, response } = await mobileApi.GET('/v1/episodes/{id}/medications', {
        params: { path: { id: episodeId! } },
      });
      if (response.status === 403) {
        const msg = (error as unknown as { message?: string } | undefined)?.message;
        throw new ForbiddenScopeError(
          msg ?? 'Medications are private according to the patient’s caregiver permission settings.',
        );
      }
      if (error || !data) throw new Error('Could not load medication schedule.');
      return data;
    },
  });
}

export function useEpisodeTasksQuery(episodeId: string | null) {
  return useQuery({
    queryKey: ['mobile-episode-tasks', episodeId],
    enabled: Boolean(episodeId),
    retry: false,
    queryFn: async () => {
      const { data, error, response } = await mobileApi.GET('/v1/episodes/{id}/tasks', {
        params: { path: { id: episodeId! } },
      });
      if (response.status === 403) {
        throw new ForbiddenScopeError('Tasks are excluded by the patient’s caregiver grant.');
      }
      if (error || !data) throw new Error('Could not load care tasks and questions.');
      return data;
    },
  });
}

export function usePersonalRoutinesQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['mobile-personal-routines'],
    enabled,
    queryFn: async () => {
      const { data, error } = await mobileApi.GET('/v1/personal/routines');
      if (error || !data) throw new Error('Could not load personal routines.');
      return data;
    },
  });
}

export function useCaregiverGrantsQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['mobile-caregiver-grants'],
    enabled,
    queryFn: async () => {
      const { data, error } = await mobileApi.GET('/v1/caregivers/grants');
      if (error || !data) throw new Error('Could not load caregiver permissions.');
      return data.grants;
    },
  });
}

export function useConsentsQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['mobile-my-consents'],
    enabled,
    queryFn: async () => {
      const { data, error } = await mobileApi.GET('/v1/me/consents');
      if (error || !data) throw new Error('Could not load DPDP consent choices.');
      return data.consents;
    },
  });
}
