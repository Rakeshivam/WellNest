import { useQuery } from '@tanstack/react-query';
import { wellnestApi } from '@/lib/api-client';

export function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export class ForbiddenScopeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ForbiddenScopeError';
  }
}

export function useMyEpisodesQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['my-episodes'],
    enabled,
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/me/episodes');
      if (error || !data) throw new Error('Could not load hospital episodes.');
      return data.episodes;
    },
  });
}

export function useSharedEpisodesQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['shared-episodes'],
    enabled,
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/me/shared-episodes');
      if (error || !data) throw new Error('Could not load caregiver shared episodes.');
      return data.sharedEpisodes;
    },
  });
}

export function useEpisodeOverviewQuery(episodeId: string | null) {
  return useQuery({
    queryKey: ['episode-overview', episodeId],
    enabled: Boolean(episodeId),
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/episodes/{id}', {
        params: { path: { id: episodeId! } },
      });
      if (error || !data) throw new Error('Could not load episode details.');
      return data;
    },
  });
}

export function useEpisodeCarePlanQuery(episodeId: string | null) {
  return useQuery({
    queryKey: ['episode-care-plan', episodeId],
    enabled: Boolean(episodeId),
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/episodes/{id}/care-plan', {
        params: { path: { id: episodeId! } },
      });
      if (error || !data) throw new Error('Could not load care plan.');
      return data;
    },
  });
}

export function useEpisodeMedicationsQuery(episodeId: string | null) {
  return useQuery({
    queryKey: ['episode-medications', episodeId],
    enabled: Boolean(episodeId),
    retry: false,
    queryFn: async () => {
      const { data, error, response } = await wellnestApi.GET('/v1/episodes/{id}/medications', {
        params: { path: { id: episodeId! } },
      });
      if (response.status === 403) {
        const msg = (error as unknown as { message?: string } | undefined)?.message;
        throw new ForbiddenScopeError(
          msg ?? 'Medications are excluded by the patient’s caregiver permission settings.',
        );
      }
      if (error || !data) throw new Error('Could not load medications.');
      return data;
    },
  });
}

export function useEpisodeTasksQuery(episodeId: string | null) {
  return useQuery({
    queryKey: ['episode-tasks', episodeId],
    enabled: Boolean(episodeId),
    retry: false,
    queryFn: async () => {
      const { data, error, response } = await wellnestApi.GET('/v1/episodes/{id}/tasks', {
        params: { path: { id: episodeId! } },
      });
      if (response.status === 403) {
        throw new ForbiddenScopeError('Tasks are excluded for this caregiver grant.');
      }
      if (error || !data) throw new Error('Could not load tasks and questions.');
      return data;
    },
  });
}

export function usePersonalRoutinesQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['personal-routines'],
    enabled,
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/personal/routines');
      if (error || !data) throw new Error('Could not load personal routines.');
      return data;
    },
  });
}

export function useCaregiverGrantsQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['caregiver-grants'],
    enabled,
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/caregivers/grants');
      if (error || !data) throw new Error('Could not load caregiver grants.');
      return data.grants;
    },
  });
}

export function useConsentsQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['my-consents'],
    enabled,
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/me/consents');
      if (error || !data) throw new Error('Could not load consent choices.');
      return data.consents;
    },
  });
}
