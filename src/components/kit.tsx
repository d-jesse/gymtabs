import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space, useTheme } from '@/lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Icon(props: { name: IconName; size?: number; color?: string }) {
  const t = useTheme();
  return <Ionicons name={props.name} size={props.size ?? 20} color={props.color ?? t.text} />;
}

/** Root for a tab screen: large title, safe-area aware, clears the tab bar. */
export function TabScreen(props: {
  title: string;
  right?: ReactNode;
  children: ReactNode;
  /** Rendered above the scroll area and stays pinned. */
  pinned?: ReactNode;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <View style={styles.tabHeader}>
        <Text style={[styles.largeTitle, { color: t.text }]} accessibilityRole="header">
          {props.title}
        </Text>
        {props.right}
      </View>
      {props.pinned}
      <ScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingBottom: insets.bottom + 110,
          gap: space.md,
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        {props.children}
      </ScrollView>
    </View>
  );
}

/** Root for a pushed or modal screen that uses the native header. */
export function Page(props: { children: ReactNode; footer?: ReactNode; scroll?: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {props.scroll === false ? (
        <View style={{ flex: 1 }}>{props.children}</View>
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={{
            padding: space.lg,
            paddingBottom: insets.bottom + space.xxl,
            gap: space.md,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive">
          {props.children}
        </ScrollView>
      )}
      {props.footer ? (
        <View
          style={{
            padding: space.lg,
            paddingBottom: Math.max(insets.bottom, space.lg),
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: t.border,
            backgroundColor: t.bg,
          }}>
          {props.footer}
        </View>
      ) : null}
    </View>
  );
}

export function Card(props: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[styles.card, { backgroundColor: t.card }, props.style]}>{props.children}</View>;
}

export function SectionTitle(props: { children: string; right?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={styles.sectionTitle}>
      <Text style={[styles.sectionText, { color: t.subtext }]} accessibilityRole="header">
        {props.children.toUpperCase()}
      </Text>
      {props.right}
    </View>
  );
}

export function Txt(props: {
  children: ReactNode;
  variant?: 'body' | 'title' | 'headline' | 'caption' | 'mono';
  color?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const t = useTheme();
  const v = props.variant ?? 'body';
  return (
    <Text
      numberOfLines={props.numberOfLines}
      style={[
        styles[v],
        { color: props.color ?? (v === 'caption' ? t.subtext : t.text) },
        props.style,
      ]}>
      {props.children}
    </Text>
  );
}

export function Button(props: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}) {
  const t = useTheme();
  const variant = props.variant ?? 'primary';
  const bg =
    variant === 'primary' ? t.accent : variant === 'secondary' ? t.elevated : 'transparent';
  const fg =
    variant === 'primary' ? t.onAccent : variant === 'danger' ? t.danger : variant === 'ghost' ? t.accent : t.text;
  const disabled = props.disabled || props.loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityHint={props.accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.button,
        props.small && styles.buttonSmall,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.7 : 1 },
        props.style,
      ]}>
      {props.loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {props.icon ? <Ionicons name={props.icon} size={props.small ? 16 : 18} color={fg} /> : null}
          <Text style={[props.small ? styles.buttonTextSmall : styles.buttonText, { color: fg }]}>
            {props.label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton(props: {
  name: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  size?: number;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      disabled={props.disabled}
      hitSlop={10}
      onPress={props.onPress}
      style={({ pressed }) => ({ opacity: props.disabled ? 0.3 : pressed ? 0.5 : 1, padding: 4 })}>
      <Ionicons name={props.name} size={props.size ?? 22} color={props.color ?? t.accent} />
    </Pressable>
  );
}

export function Chip(props: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  color?: string;
  icon?: IconName;
}) {
  const t = useTheme();
  const tint = props.color ?? t.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ selected: !!props.selected }}
      onPress={props.onPress}
      onLongPress={props.onLongPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: props.selected ? tint : t.card,
          borderColor: props.selected ? tint : t.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      {props.icon ? (
        <Ionicons name={props.icon} size={15} color={props.selected ? '#fff' : t.text} />
      ) : null}
      <Text style={[styles.chipText, { color: props.selected ? '#fff' : t.text }]} numberOfLines={1}>
        {props.label}
      </Text>
    </Pressable>
  );
}

export function ChipRow(props: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={[{ flexGrow: 0, flexShrink: 0 }, props.style]}
      contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}>
      {props.children}
    </ScrollView>
  );
}

export function Field(props: TextInputProps & { label?: string }) {
  const t = useTheme();
  const { label, style, ...rest } = props;
  return (
    <View style={{ gap: 6 }}>
      {label ? <Txt variant="caption">{label}</Txt> : null}
      <TextInput
        placeholderTextColor={t.subtext}
        accessibilityLabel={label ?? props.placeholder}
        {...rest}
        style={[
          styles.input,
          { backgroundColor: t.card, color: t.text, borderColor: t.border },
          style,
        ]}
      />
    </View>
  );
}

export function SearchField(props: { value: string; onChangeText: (v: string) => void; placeholder?: string }) {
  const t = useTheme();
  return (
    <View style={[styles.search, { backgroundColor: t.elevated }]}>
      <Ionicons name="search" size={16} color={t.subtext} />
      <TextInput
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder ?? 'Search'}
        placeholderTextColor={t.subtext}
        accessibilityLabel={props.placeholder ?? 'Search'}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        returnKeyType="search"
        style={{ flex: 1, color: t.text, fontSize: 16, paddingVertical: 9 }}
      />
    </View>
  );
}

export function Stepper(props: {
  label: string;
  value: string;
  onDec: () => void;
  onInc: () => void;
  decDisabled?: boolean;
  incDisabled?: boolean;
}) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 4, flex: 1 }}>
      <Txt variant="caption">{props.label}</Txt>
      <View style={[styles.stepper, { backgroundColor: t.elevated }]}>
        <IconButton
          name="remove"
          label={`Decrease ${props.label}`}
          onPress={props.onDec}
          disabled={props.decDisabled}
          color={t.text}
          size={18}
        />
        <Text style={[styles.stepperValue, { color: t.text }]}>{props.value}</Text>
        <IconButton
          name="add"
          label={`Increase ${props.label}`}
          onPress={props.onInc}
          disabled={props.incDisabled}
          color={t.text}
          size={18}
        />
      </View>
    </View>
  );
}

export function ListRow(props: {
  title: string;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  destructive?: boolean;
  last?: boolean;
}) {
  const t = useTheme();
  const body = (
    <View
      style={[
        styles.listRow,
        !props.last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.border },
      ]}>
      {props.left}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.body, { color: props.destructive ? t.danger : t.text }]} numberOfLines={1}>
          {props.title}
        </Text>
        {props.subtitle ? (
          <Text style={[styles.caption, { color: t.subtext }]} numberOfLines={2}>
            {props.subtitle}
          </Text>
        ) : null}
      </View>
      {props.right}
      {props.chevron ? <Ionicons name="chevron-forward" size={18} color={t.subtext} /> : null}
    </View>
  );
  if (!props.onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      {body}
    </Pressable>
  );
}

export function Empty(props: { icon: IconName; title: string; body: string; children?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name={props.icon} size={44} color={t.subtext} />
      <Txt variant="headline" style={{ textAlign: 'center' }}>
        {props.title}
      </Txt>
      <Txt variant="caption" style={{ textAlign: 'center', fontSize: 15, lineHeight: 21 }}>
        {props.body}
      </Txt>
      {props.children}
    </View>
  );
}

/** Text-style button for native navigation headers. */
export function HeaderButton(props: { label: string; onPress: () => void; bold?: boolean; disabled?: boolean; color?: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      disabled={props.disabled}
      hitSlop={10}
      onPress={props.onPress}
      style={({ pressed }) => ({ opacity: props.disabled ? 0.35 : pressed ? 0.5 : 1, paddingHorizontal: 6 })}>
      <Text style={{ color: props.color ?? t.accent, fontSize: 17, fontWeight: props.bold ? '600' : '400' }}>
        {props.label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.sm,
  },
  largeTitle: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.md },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.sm,
    paddingHorizontal: 4,
  },
  sectionText: { fontSize: 13, fontWeight: '600', letterSpacing: 0.4 },
  body: { fontSize: 16 },
  title: { fontSize: 22, fontWeight: '700' },
  headline: { fontSize: 17, fontWeight: '600' },
  caption: { fontSize: 13 },
  mono: { fontSize: 16, fontVariant: ['tabular-nums'] },
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  buttonSmall: { minHeight: 36, paddingHorizontal: space.md, borderRadius: radius.sm },
  buttonText: { fontSize: 17, fontWeight: '600' },
  buttonTextSmall: { fontSize: 15, fontWeight: '600' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    maxWidth: 220,
  },
  chipText: { fontSize: 15, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 17,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: radius.md,
    paddingHorizontal: 12,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    height: 38,
    alignSelf: 'stretch',
  },
  stepperValue: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 12,
    minHeight: 48,
  },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.xl },
});
