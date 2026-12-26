import { router } from 'expo-router';
import { View } from 'react-native';

import { Card, Divider, Row, SectionTitle } from '../ui';
import { formatDate, type FinanceData } from './model';
import { nextTrip, PLAN_LOOK } from './trip';

/** Chuyến đang đi hoặc sắp đi: đếm ngược và kế hoạch của ngày gần nhất. Không có chuyến nào thì không hiện. */
export function TripCard({ data, today }: { data: FinanceData; today: string }) {
  const trip = nextTrip(data, today);
  if (!trip) return null;
  const { event, left, length, day } = trip;
  const open = () => router.navigate({ pathname: '/tai-khoan', params: { mo: 'events' } });
  const when = left > 1 ? `Còn ${left} ngày` : left === 1 ? 'Ngày mai đi' : length > 1 ? `Ngày ${1 - left}/${length}` : 'Hôm nay';
  return (
    <View>
      <SectionTitle title="Chuyến đi" />
      <Card>
        <Row label={event.name} icon="bag-suitcase" color="#B0306A" value={when} onPress={open} />
        {day.items.slice(0, 4).map((x) => (
          <View key={x.id}>
            <Divider />
            <Row
              label={x.name}
              icon={PLAN_LOOK[x.type].icon}
              color={PLAN_LOOK[x.type].color}
              value={`${day.date === today ? 'Hôm nay' : formatDate(day.date).slice(0, 5)} · ${x.time}`}
              onPress={open}
            />
          </View>
        ))}
      </Card>
    </View>
  );
}
