import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Press } from '../motion';
import { useColors } from '../theme';
import { Badge, Button, Card, ColorPicker, ErrorText, Icon, OptionRow, Row, TextButton } from '../ui';
import { CATEGORY_COLORS, CATEGORY_ICONS, lookOf, type CategoryIcon } from './category-look';
import { useFinance } from './FinanceContext';
import { familyOf, mergeCategory, moveCategoryFirst, newId, removeCategory, rootOf, saveCategory, type Category } from './model';
import { MoneyInput } from './MoneyInput';

/** Thêm khoản nhỏ mới (`income`: mục thu), hoặc sửa tên, ngân sách, biểu tượng, màu của khoản đang có. */
export function CategoryEditor(props: {
  category?: Category;
  income?: boolean;
  onSaved: (id: string) => void;
  onCancel: () => void;
}) {
  const c = useColors();
  const { data, update } = useFinance();
  const [name, setName] = useState(props.category?.name ?? '');
  const [look, setLook] = useState(() => lookOf(props.category));
  const [budget, setBudget] = useState(props.category?.budget ?? 0);
  const [weekBudget, setWeekBudget] = useState(props.category?.weekBudget ?? 0);
  const [parent, setParent] = useState(() => {
    const id = props.category?.id;
    const root = id && rootOf(data!.categories, id);
    return root === id ? undefined : root;
  });
  const [choosing, setChoosing] = useState(false); // đang chọn mục lớn
  const [confirming, setConfirming] = useState(false);
  const [merging, setMerging] = useState<string | null>(null); // '' là đang chọn mục để gộp vào
  const [error, setError] = useState<string | null>(null);

  const income = props.category ? props.category.income : props.income;
  const others = data!.categories.filter((x) => !x.deleted && x.id !== props.category?.id && !!x.income === !!income);
  const roots = others.filter((x) => rootOf(data!.categories, x.id) === x.id);
  const hasChildren = !!props.category && familyOf(data!.categories.filter((x) => !x.deleted), props.category.id).size > 1;
  const target = others.find((x) => x.id === merging);
  const count = data!.transactions.filter((t) => t.categoryId === props.category?.id).length;

  const save = () => {
    const id = props.category?.id ?? newId();
    try {
      update((d) => saveCategory(d, { id, name, ...look, budget, ...(weekBudget && { weekBudget }), ...(income && { income }), ...(parent && { parent }) }));
      props.onSaved(id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Card>
      <View style={styles.content}>
        <View style={styles.name}>
          <Badge icon={look.icon} color={look.color} size={48} />
          <TextInput
            style={[styles.input, { backgroundColor: c.background, color: c.text }]}
            accessibilityLabel="Tên khoản nhỏ"
            placeholder={income ? 'Tên khoản, ví dụ Làm thêm' : 'Tên khoản, ví dụ Cà phê'}
            placeholderTextColor={c.muted}
            value={name}
            onChangeText={setName}
            onSubmitEditing={save}
            maxLength={30}
            autoFocus={!props.category}
          />
        </View>
        {!income && (
          <>
            <Text style={{ fontSize: 14, color: c.muted }}>Ngân sách (để trống nếu không đặt)</Text>
            {([['Mỗi tháng', budget, setBudget], ['Mỗi tuần', weekBudget, setWeekBudget]] as const).map(([label, value, set]) => (
              <View key={label} style={styles.name}>
                <Text style={{ fontSize: 16, color: c.text, width: 88 }}>{label}</Text>
                <MoneyInput
                  label={`Ngân sách ${label.toLowerCase()}`}
                  style={[styles.input, { backgroundColor: c.background, color: c.text }]}
                  value={value}
                  onChange={set}
                />
                <Text style={{ fontSize: 16, color: c.text }}>đ</Text>
              </View>
            ))}
          </>
        )}
        {!hasChildren && roots.length > 0 && (
          <View>
            <Row
              label="Nằm trong mục" icon="file-tree" color="#4F6470" expanded={choosing}
              value={roots.find((x) => x.id === parent)?.name ?? 'Không'} onPress={() => setChoosing(!choosing)}
            />
            {choosing && (
              <View accessibilityRole="radiogroup" style={{ paddingLeft: 20 }}>
                {[{ id: undefined, name: 'Không', icon: 'close' as const, color: '#4F6470' }, ...roots.map((x) => ({ id: x.id, name: x.name, ...lookOf(x) }))].map((x) => (
                  <OptionRow
                    key={x.id ?? 'none'} label={x.name} icon={x.icon} color={x.color} selected={x.id === parent}
                    onPress={() => {
                      setParent(x.id);
                      setChoosing(false);
                    }}
                  />
                ))}
              </View>
            )}
          </View>
        )}
        <Text style={{ fontSize: 14, color: c.muted }}>Biểu tượng</Text>
        <View accessibilityRole="radiogroup" style={styles.grid}>
          {(Object.keys(CATEGORY_ICONS) as CategoryIcon[]).map((icon) => (
            <Press
              key={icon}
              accessibilityRole="radio"
              accessibilityLabel={CATEGORY_ICONS[icon]}
              accessibilityState={{ checked: icon === look.icon }}
              onPress={() => setLook({ ...look, icon })}
              style={[
                styles.icon,
                { backgroundColor: c.background, borderColor: icon === look.icon ? c.accent : c.background },
              ]}
            >
              <Icon name={icon} color={icon === look.icon ? c.text : c.muted} />
            </Press>
          ))}
        </View>
        <Text style={{ fontSize: 14, color: c.muted }}>Màu</Text>
        <ColorPicker colors={CATEGORY_COLORS} value={look.color} onChange={(color) => setLook({ ...look, color })} />
        <ErrorText>{error}</ErrorText>
        <Button label="Lưu khoản nhỏ" onPress={save} />
        <View style={styles.actions}>
          <TextButton label="Huỷ khoản nhỏ" onPress={props.onCancel} />
          {props.category && !confirming && (
            <TextButton
              label="Đưa lên đầu"
              onPress={() => {
                update((d) => moveCategoryFirst(d, props.category!.id));
                props.onCancel();
              }}
            />
          )}
          {props.category && !confirming && others.length > 0 && (
            <TextButton label="Gộp vào mục khác" onPress={() => setMerging(merging === null ? '' : null)} />
          )}
          {props.category && !confirming && (
            <TextButton danger label="Xoá khoản nhỏ" onPress={() => setConfirming(true)} />
          )}
        </View>
        {props.category && !confirming && merging !== null && (
          <View>
            <View accessibilityRole="radiogroup">
              {(target ? [target] : others).map((x) => (
                <OptionRow key={x.id} label={x.name} {...lookOf(x)} selected={x === target} onPress={() => setMerging(target ? '' : x.id)} />
              ))}
            </View>
            {target && (
              <>
                <Text style={{ fontSize: 14, color: c.danger }}>
                  Chuyển {count} khoản sang "{target.name}" rồi bỏ "{props.category.name}". Không tách lại được.
                </Text>
                <View style={styles.actions}>
                  <TextButton label="Không gộp" onPress={() => setMerging(null)} />
                  <TextButton
                    danger
                    label="Gộp"
                    onPress={() => {
                      update((d) => mergeCategory(d, props.category!.id, target.id));
                      props.onCancel();
                    }}
                  />
                </View>
              </>
            )}
          </View>
        )}
        {props.category && confirming && (
          <View style={styles.actions}>
            <Text style={{ fontSize: 14, color: c.text }}>
              Xoá "{props.category.name}"? Các khoản đã ghi vẫn giữ nguyên.
            </Text>
            <TextButton
              danger
              label="Xoá hẳn"
              onPress={() => {
                update((d) => removeCategory(d, props.category!.id));
                props.onCancel();
              }}
            />
            <TextButton label="Giữ lại" onPress={() => setConfirming(false)} />
          </View>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 12, gap: 12 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  input: { flex: 1, minWidth: 0, minHeight: 48, borderRadius: 10, paddingHorizontal: 14, fontSize: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  icon: {
    width: 46, height: 46, borderRadius: 12, borderWidth: 2, alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 24 },
});
