import { useState } from 'react';

import { CheckList } from '../CheckList';
import { Button, Sheet } from '../ui';
import { useFinance } from './FinanceContext';
import { newId, throwAway, type Event, type PackItem } from './model';
import { editEvent } from './trip';

const USUAL = ['Giấy tờ tuỳ thân', 'Tiền mặt', 'Sạc điện thoại', 'Quần áo', 'Bàn chải, kem đánh răng', 'Thuốc'];

/** Danh sách đồ cần mang, mỗi thay đổi được lưu ngay. */
export function PackingSheet({ event, onClose }: { event: Event; onClose: () => void }) {
  const { update } = useFinance();
  const [name, setName] = useState('');
  const packing = event.packing ?? [];
  const change = (next: (list: PackItem[]) => PackItem[]) =>
    update((d) => editEvent(d, event.id, (e) => ({ packing: next(e.packing ?? []) })));
  const add = () => {
    const text = name.trim().normalize('NFC');
    if (!text) return;
    change((list) => [...list, { id: newId(), name: text }]);
    setName('');
  };

  return (
    <Sheet title="Đồ cần mang" onClose={onClose}>
      <CheckList
        label="Tên món đồ"
        placeholder="Thêm món đồ"
        text={name}
        onText={setName}
        onAdd={add}
        items={packing.map((x) => ({ name: x.name, done: !!x.done }))}
        onToggle={(i) => change((list) => list.map((y) => (y.id === packing[i].id ? { ...y, done: !y.done } : y)))}
        onRemove={(i) =>
          update((d) =>
            throwAway(
              editEvent(d, event.id, (e) => ({ packing: e.packing?.filter((y) => y.id !== packing[i].id) })),
              { type: 'pack', item: packing[i], eventId: event.id },
            ),
          )
        }
      />
      {packing.length === 0 && (
        <Button soft icon="plus" label="Thêm đồ thường mang" onPress={() => change(() => USUAL.map((x) => ({ id: newId(), name: x })))} />
      )}
    </Sheet>
  );
}
