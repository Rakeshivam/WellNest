import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { wellnestAccessibility, wellnestColors, wellnestSpacing } from '@wellnest/design-tokens';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import { mobileApi } from '@/lib/api';

export default function CaregiversScreen() {
  const queryClient = useQueryClient();
  const { actor } = useMobileAuth();
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');

  const grantsQuery = useQuery({
    queryKey: ['mobile-caregiver-grants'],
    enabled: Boolean(actor),
    queryFn: async () => {
      const { data, error } = await mobileApi.GET('/v1/caregivers/grants');
      if (error || !data) throw new Error('Failed to load caregivers');
      return data.grants;
    },
  });

  const inviteMutation = useMutation({
    mutationFn: async () => {
      const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      const { error } = await mobileApi.POST('/v1/caregivers/invitations', {
        body: {
          caregiverName: name,
          caregiverPhoneOrEmail: contact,
          scopes: ['VIEW_PLAN', 'VIEW_TASKS'],
          expiresAt,
        },
      });
      if (error) throw new Error('Could not invite caregiver');
    },
    onSuccess: () => {
      setName('');
      setContact('');
      void queryClient.invalidateQueries({ queryKey: ['mobile-caregiver-grants'] });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (id: string) => {
      await mobileApi.DELETE('/v1/caregivers/grants/{id}', {
        params: { path: { id } },
      });
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['mobile-caregiver-grants'] }),
  });

  const grants = grantsQuery.data ?? [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.heading}>Patient-Controlled Caregiver Access</Text>
        <Text style={styles.body}>
          Invite a family member with scoped permissions and revoke access anytime in one tap.
        </Text>

        {actor && (
          <>
            <TextInput
              placeholder="Caregiver Name"
              value={name}
              onChangeText={setName}
              style={styles.input}
            />
            <TextInput
              placeholder="Phone or Email"
              value={contact}
              onChangeText={setContact}
              autoCapitalize="none"
              style={styles.input}
            />
            <Pressable
              style={styles.primaryBtn}
              onPress={() => inviteMutation.mutate()}
              disabled={inviteMutation.isPending || name.trim().length < 2}
            >
              <Text style={styles.primaryBtnText}>Grant 14-Day View Access</Text>
            </Pressable>
          </>
        )}
      </View>

      {grants.map((g) => (
        <View key={g.id} style={styles.card}>
          <Text style={styles.grantTitle}>{g.caregiverName}</Text>
          <Text style={styles.body}>
            {g.caregiverContact} • {g.active ? 'Active' : 'Revoked'}
          </Text>
          {g.active && (
            <Pressable style={styles.revokeBtn} onPress={() => revokeMutation.mutate(g.id)}>
              <Text style={styles.revokeText}>Revoke Access</Text>
            </Pressable>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: wellnestSpacing.md,
    gap: wellnestSpacing.md,
    backgroundColor: wellnestColors.surface.canvas,
  },
  card: {
    backgroundColor: wellnestColors.surface.card,
    borderColor: wellnestColors.border.subtle,
    borderWidth: 1,
    borderRadius: 12,
    padding: wellnestSpacing.md,
    gap: wellnestSpacing.sm,
  },
  heading: { fontSize: 19, fontWeight: '700', color: wellnestColors.text.primary },
  grantTitle: { fontSize: 17, fontWeight: '700', color: wellnestColors.text.primary },
  body: { fontSize: 15, lineHeight: 22, color: wellnestColors.text.secondary },
  input: {
    minHeight: wellnestAccessibility.minTouchTargetPx,
    borderWidth: 1,
    borderColor: wellnestColors.border.default,
    borderRadius: 8,
    paddingHorizontal: wellnestSpacing.md,
    fontSize: 16,
  },
  primaryBtn: {
    minHeight: wellnestAccessibility.minTouchTargetPx,
    borderRadius: 8,
    backgroundColor: wellnestColors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: wellnestColors.text.inverse, fontSize: 16, fontWeight: '700' },
  revokeBtn: {
    minHeight: wellnestAccessibility.minTouchTargetPx,
    borderRadius: 8,
    backgroundColor: wellnestColors.emergency.solid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revokeText: { color: wellnestColors.text.inverse, fontSize: 15, fontWeight: '700' },
});
