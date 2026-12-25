import { router } from 'expo-router';
import { View } from 'react-native';

import { Card, Divider, Row, SectionTitle } from '../ui';
import { formatDate, shortVnd, type FinanceData } from './model';
import { upcoming } from './upcoming';

/** Khoản sắp tới hạn trong 7 ngày. Không có gì thì không hiện. */
export function UpcomingCard({ data, today }: { data: FinanceData; today: string }) {
  const items = upcoming(data, today);
  if (items.length === 0) return null;
  return (
    <View>
      <SectionTitle title="Sắp tới" />
      <Card>
        {items.map((x, i) => (
          <View key={x.id}>
            {i > 0 && <Divider />}
            <Row
              label={x.title}
              icon={x.date < today ? 'alert' : 'calendar-clock'}
              color={x.date < today ? '#A8432F' : '#1B6CB0'}
              value={`${x.date < today ? 'Quá hẹn' : formatDate(x.date).slice(0, 5)}${x.amount ? ` · ${x.income ? '+' : '-'}${shortVnd(x.amount)}` : ''}`}
              onPress={() => router.navigate({ pathname: '/tai-khoan', params: { mo: x.page } })}
            />
          </View>
        ))}
      </Card>
    </View>
  );
}
