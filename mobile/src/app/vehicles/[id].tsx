import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Bike } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Money, RegPlate } from '@/components/domain';
import { StatusChip } from '@/components/ui/Chips';
import { EmptyState, ErrorState, Loading } from '@/components/ui/Feedback';
import { Card, Screen, Section } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { formatPhone, relativeDay } from '@/lib/format';
import type { Vehicle } from '@/lib/types';
import { space } from '@/theme/tokens';

type Hist = { job_id: string; job_no: number; status: string; created_at: string; odometer_km: number | null; complaints: string | null; items: string[]; total_paise: number | null };

export default function VehicleHistory() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const v = useQuery({ queryKey: ['vehicle', id], queryFn: () => api<Vehicle>('GET', `/vehicles/${id}`) });
  const h = useQuery({ queryKey: ['vehicle-history', id], queryFn: () => api<{ items: Hist[] }>('GET', `/vehicles/${id}/history`) });
  if (v.isLoading) return <Screen title="Bike"><Loading /></Screen>;
  if (v.error || !v.data) return <Screen title="Bike"><ErrorState error={v.error} onRetry={v.refetch} /></Screen>;
  const ve = v.data;
  return (
    <Screen title="Service history" refreshing={h.isRefetching} onRefresh={h.refetch}>
      <RegPlate reg={ve.reg_no} size="lg" ev={ve.is_ev} unverified={!ve.reg_format_ok} />
      <View>
        <Text variant="heading">{[ve.make, ve.model].filter(Boolean).join(' ') || 'Bike'}</Text>
        <Pressable onPress={() => router.push(`/customers/${ve.customer_id}`)}>
          <Text variant="body" color="action">{ve.customer_name || 'Customer'} · {formatPhone(ve.customer_phone)}</Text>
        </Pressable>
        {ve.last_odometer_km ? <Text variant="meta" color="secondary">Last odometer {ve.last_odometer_km.toLocaleString('en-IN')} km</Text> : null}
      </View>
      <Section title="Visits">
        {h.isLoading ? <Loading /> : h.data?.items.length ? (
          h.data.items.map((j) => (
            <Pressable key={j.job_id} accessibilityRole="button" accessibilityLabel={`Job ${j.job_no}`} onPress={() => router.push(`/jobs/${j.job_id}`)}>
              <Card style={{ gap: space[1] }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text variant="label">#{j.job_no} · {relativeDay(j.created_at)}</Text>
                  <StatusChip status={j.status} />
                </View>
                {j.odometer_km ? <Text variant="meta" color="secondary">{j.odometer_km.toLocaleString('en-IN')} km</Text> : null}
                <Text variant="body" numberOfLines={2}>{j.items.join(', ') || j.complaints || 'No work recorded'}</Text>
                {j.total_paise !== null ? <Money paise={j.total_paise} /> : null}
              </Card>
            </Pressable>
          ))
        ) : (
          <EmptyState icon={Bike} title="First visit" body="History will appear here." />
        )}
      </Section>
    </Screen>
  );
}
