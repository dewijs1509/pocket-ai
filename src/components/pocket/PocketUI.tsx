import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import type {
  KeyboardTypeOptions,
  StyleProp,
  TextInputProps,
  TextStyle,
  ViewStyle,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_RADIUS, POCKET_SPACING, withAlpha} from '../../theme/pocket';
import type {PocketPalette} from '../../theme/pocket';
import {PocketIcon} from './PocketIcon';
import type {PocketIconName} from './PocketIcon';

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

function toneColors(tone: Tone, p: PocketPalette): {fg: string; bg: string} {
  switch (tone) {
    case 'accent':
      return {fg: p.accent, bg: p.accentSoft};
    case 'success':
      return {fg: p.success, bg: p.successSoft};
    case 'warning':
      return {fg: p.warning, bg: p.warningSoft};
    case 'danger':
      return {fg: p.danger, bg: p.dangerSoft};
    case 'info':
      return {fg: p.info, bg: p.infoSoft};
    default:
      return {fg: p.textSecondary, bg: p.surfaceInset};
  }
}

// ---------------------------------------------------------------------------
// Screen & header
// ---------------------------------------------------------------------------

export const PocketScreen: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({children, style}) => {
  const p = usePocketTheme();
  return (
    <View style={[{flex: 1, backgroundColor: p.bg}, style]}>{children}</View>
  );
};

interface HeaderProps {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  left?: React.ReactNode;
  large?: boolean;
}

export const PocketHeader: React.FC<HeaderProps> = ({
  title,
  subtitle,
  onBack,
  right,
  left,
  large,
}) => {
  const p = usePocketTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: insets.top + 8,
        paddingHorizontal: POCKET_SPACING.lg,
        paddingBottom: POCKET_SPACING.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
      }}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Terug"
          onPress={onBack}
          hitSlop={10}
          style={({pressed}) => ({
            width: 38,
            height: 38,
            borderRadius: 19,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: p.surfaceRaised,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: p.border,
            opacity: pressed ? 0.7 : 1,
          })}>
          <PocketIcon name="chevronLeft" size={20} color={p.text} />
        </Pressable>
      ) : left ? (
        left
      ) : null}
      <View style={{flex: 1}}>
        {title ? (
          <Text
            numberOfLines={1}
            style={{
              color: p.text,
              fontSize: large ? 28 : 22,
              fontWeight: '700',
              letterSpacing: large ? -0.6 : -0.3,
            }}>
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text
            numberOfLines={1}
            style={{color: p.textMuted, fontSize: 13, marginTop: 2}}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
};

// ---------------------------------------------------------------------------
// Card, section, list row
// ---------------------------------------------------------------------------

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean;
  testID?: string;
}

export const PocketCard: React.FC<CardProps> = ({
  children,
  style,
  onPress,
  padded = true,
  testID,
}) => {
  const p = usePocketTheme();
  const base: ViewStyle = {
    backgroundColor: p.surface,
    borderRadius: POCKET_RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: p.border,
    padding: padded ? POCKET_SPACING.lg : 0,
  };
  if (!onPress) {
    return (
      <View testID={testID} style={[base, style]}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({pressed}) => [base, style, pressed && {opacity: 0.82}]}>
      {children}
    </Pressable>
  );
};

export const PocketSection: React.FC<{
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}> = ({title, subtitle, actionLabel, onAction, style}) => {
  const p = usePocketTheme();
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'flex-end',
          marginTop: POCKET_SPACING.xxl,
          marginBottom: POCKET_SPACING.md,
          gap: 12,
        },
        style,
      ]}>
      <View style={{flex: 1}}>
        <Text
          style={{
            color: p.text,
            fontSize: 17,
            fontWeight: '700',
            letterSpacing: -0.2,
          }}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={{
              color: p.textMuted,
              fontSize: 12.5,
              marginTop: 3,
              lineHeight: 18,
            }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <Text style={{color: p.accent, fontSize: 13, fontWeight: '600'}}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
};

export const PocketListRow: React.FC<{
  title: string;
  subtitle?: string;
  icon?: PocketIconName;
  iconColor?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  testID?: string;
}> = ({
  title,
  subtitle,
  icon,
  iconColor,
  right,
  onPress,
  destructive,
  testID,
}) => {
  const p = usePocketTheme();
  const content = (
    <>
      {icon ? (
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: destructive ? p.dangerSoft : p.surfaceRaised,
          }}>
          <PocketIcon
            name={icon}
            size={19}
            color={destructive ? p.danger : (iconColor ?? p.textSecondary)}
          />
        </View>
      ) : null}
      <View style={{flex: 1}}>
        <Text
          numberOfLines={2}
          style={{
            color: destructive ? p.danger : p.text,
            fontSize: 15,
            fontWeight: '600',
          }}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={2}
            style={{
              color: p.textMuted,
              fontSize: 12.5,
              marginTop: 2,
              lineHeight: 17,
            }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ??
        (onPress ? (
          <PocketIcon name="chevronRight" size={18} color={p.textFaint} />
        ) : null)}
    </>
  );
  const rowStyle: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: p.surface,
    borderRadius: POCKET_RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: p.border,
  };
  if (!onPress) {
    return (
      <View testID={testID} style={rowStyle}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({pressed}) => [rowStyle, pressed && {opacity: 0.78}]}>
      {content}
    </Pressable>
  );
};

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';

export const PocketButton: React.FC<{
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: PocketIconName;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}> = ({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  small,
  style,
  testID,
}) => {
  const p = usePocketTheme();
  let bg = p.accent;
  let fg = p.onAccent;
  let border = 'transparent';
  if (variant === 'secondary') {
    bg = p.surfaceRaised;
    fg = p.text;
    border = p.border;
  } else if (variant === 'outline') {
    bg = 'transparent';
    fg = p.text;
    border = p.borderStrong;
  } else if (variant === 'ghost') {
    bg = 'transparent';
    fg = p.accent;
    border = 'transparent';
  } else if (variant === 'danger') {
    bg = p.dangerSoft;
    fg = p.danger;
    border = withAlpha(p.danger, 0.3);
  }
  const inactive = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: Boolean(inactive)}}
      disabled={inactive}
      onPress={onPress}
      style={({pressed}) => [
        {
          minHeight: small ? 36 : 46,
          paddingHorizontal: small ? 12 : 18,
          borderRadius: POCKET_RADIUS.md,
          backgroundColor: bg,
          borderWidth: variant === 'primary' ? 0 : StyleSheet.hairlineWidth,
          borderColor: border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: inactive ? 0.45 : pressed ? 0.82 : 1,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : icon ? (
        <PocketIcon
          name={icon}
          size={small ? 16 : 18}
          color={fg}
          strokeWidth={2}
        />
      ) : null}
      <Text
        numberOfLines={1}
        style={{
          color: fg,
          fontSize: small ? 13 : 14.5,
          fontWeight: '600',
          letterSpacing: 0.1,
        }}>
        {label}
      </Text>
    </Pressable>
  );
};

export const PocketIconButton: React.FC<{
  icon: PocketIconName;
  onPress?: () => void;
  accessibilityLabel: string;
  tone?: Tone;
  disabled?: boolean;
  size?: number;
  testID?: string;
}> = ({
  icon,
  onPress,
  accessibilityLabel,
  tone = 'neutral',
  disabled,
  size = 38,
  testID,
}) => {
  const p = usePocketTheme();
  const {fg, bg} = toneColors(tone, p);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({pressed}) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: bg,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: p.border,
        opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
      })}>
      <PocketIcon name={icon} size={size * 0.5} color={fg} />
    </Pressable>
  );
};

export const PocketChip: React.FC<{
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: PocketIconName;
  disabled?: boolean;
}> = ({label, selected, onPress, icon, disabled}) => {
  const p = usePocketTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{
        selected: Boolean(selected),
        disabled: Boolean(disabled),
      }}
      disabled={disabled}
      onPress={onPress}
      style={({pressed}) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: POCKET_RADIUS.pill,
        backgroundColor: selected ? p.accentSoft : p.surfaceRaised,
        borderWidth: 1,
        borderColor: selected ? withAlpha(p.accent, 0.55) : p.border,
        opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
      })}>
      {icon ? (
        <PocketIcon
          name={icon}
          size={14}
          color={selected ? p.accent : p.textMuted}
          strokeWidth={2}
        />
      ) : null}
      <Text
        numberOfLines={1}
        style={{
          color: selected ? p.accent : p.textSecondary,
          fontSize: 12.5,
          fontWeight: selected ? '700' : '500',
        }}>
        {label}
      </Text>
    </Pressable>
  );
};

export const PocketBadge: React.FC<{label: string; tone?: Tone}> = ({
  label,
  tone = 'neutral',
}) => {
  const p = usePocketTheme();
  const {fg, bg} = toneColors(tone, p);
  return (
    <View
      style={{
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: POCKET_RADIUS.pill,
        backgroundColor: bg,
        alignSelf: 'flex-start',
      }}>
      <Text
        style={{
          color: fg,
          fontSize: 10.5,
          fontWeight: '700',
          letterSpacing: 0.2,
        }}>
        {label}
      </Text>
    </View>
  );
};

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

interface PocketInputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  hint?: string;
  error?: string;
  minHeight?: number;
  style?: StyleProp<TextStyle>;
}

export const PocketInput: React.FC<PocketInputProps> = ({
  label,
  hint,
  error,
  minHeight,
  multiline,
  style,
  ...rest
}) => {
  const p = usePocketTheme();
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={{gap: 6}}>
      {label ? (
        <Text
          style={{color: p.textSecondary, fontSize: 12.5, fontWeight: '600'}}>
          {label}
        </Text>
      ) : null}
      <TextInput
        {...rest}
        multiline={multiline}
        onFocus={event => {
          setFocused(true);
          rest.onFocus?.(event);
        }}
        onBlur={event => {
          setFocused(false);
          rest.onBlur?.(event);
        }}
        placeholderTextColor={p.textFaint}
        selectionColor={p.accent}
        style={[
          {
            color: p.text,
            backgroundColor: p.surfaceInset,
            borderWidth: 1,
            borderColor: error
              ? p.danger
              : focused
                ? withAlpha(p.accent, 0.7)
                : p.border,
            borderRadius: POCKET_RADIUS.md,
            paddingHorizontal: 13,
            paddingVertical: 11,
            fontSize: 14,
            minHeight: multiline ? (minHeight ?? 110) : 46,
            textAlignVertical: multiline ? 'top' : 'center',
          },
          style,
        ]}
      />
      {error ? (
        <Text style={{color: p.danger, fontSize: 12}}>{error}</Text>
      ) : hint ? (
        <Text style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
};

export const PocketToggleRow: React.FC<{
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}> = ({title, subtitle, value, onValueChange, disabled}) => {
  const p = usePocketTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 11,
        paddingHorizontal: 14,
        backgroundColor: p.surface,
        borderRadius: POCKET_RADIUS.md,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: p.border,
      }}>
      <View style={{flex: 1}}>
        <Text style={{color: p.text, fontSize: 14.5, fontWeight: '600'}}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={{
              color: p.textMuted,
              fontSize: 12,
              marginTop: 2,
              lineHeight: 17,
            }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
        trackColor={{false: p.surfaceInset, true: withAlpha(p.accent, 0.55)}}
        thumbColor={value ? p.accent : p.textMuted}
      />
    </View>
  );
};

export const PocketSearchInput: React.FC<{
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
}> = ({value, onChangeText, placeholder, onSubmit}) => {
  const p = usePocketTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: p.surfaceInset,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: p.border,
        borderRadius: POCKET_RADIUS.md,
        paddingHorizontal: 12,
        height: 44,
      }}>
      <PocketIcon name="search" size={17} color={p.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={p.textFaint}
        selectionColor={p.accent}
        returnKeyType="search"
        onSubmitEditing={onSubmit}
        autoCapitalize="none"
        autoCorrect={false}
        style={{flex: 1, color: p.text, fontSize: 14, paddingVertical: 0}}
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={8}
          accessibilityLabel="Zoekveld leegmaken">
          <PocketIcon name="close" size={16} color={p.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
};

// ---------------------------------------------------------------------------
// Feedback & layout helpers
// ---------------------------------------------------------------------------

export const PocketProgressBar: React.FC<{
  progress: number;
  tone?: 'accent' | 'success' | 'warning' | 'danger';
  height?: number;
}> = ({progress, tone = 'accent', height = 6}) => {
  const p = usePocketTheme();
  const color =
    tone === 'success'
      ? p.success
      : tone === 'warning'
        ? p.warning
        : tone === 'danger'
          ? p.danger
          : p.accent;
  const clamped = Math.max(
    0,
    Math.min(1, Number.isFinite(progress) ? progress : 0),
  );
  return (
    <View
      style={{
        height,
        borderRadius: height,
        backgroundColor: p.surfaceInset,
        overflow: 'hidden',
      }}>
      <View
        style={{
          width: `${Math.round(clamped * 100)}%`,
          height,
          borderRadius: height,
          backgroundColor: color,
        }}
      />
    </View>
  );
};

export const PocketEmpty: React.FC<{
  icon: PocketIconName;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({icon, title, message, actionLabel, onAction}) => {
  const p = usePocketTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        paddingVertical: 36,
        paddingHorizontal: 24,
        gap: 10,
      }}>
      <View
        style={{
          width: 58,
          height: 58,
          borderRadius: 20,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: p.accentSofter,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: withAlpha(p.accent, 0.25),
          marginBottom: 4,
        }}>
        <PocketIcon name={icon} size={26} color={p.accent} />
      </View>
      <Text
        style={{
          color: p.text,
          fontSize: 16.5,
          fontWeight: '700',
          textAlign: 'center',
        }}>
        {title}
      </Text>
      <Text
        style={{
          color: p.textMuted,
          fontSize: 13,
          textAlign: 'center',
          lineHeight: 19,
        }}>
        {message}
      </Text>
      {actionLabel && onAction ? (
        <PocketButton
          label={actionLabel}
          onPress={onAction}
          icon="plus"
          small
          style={{marginTop: 8}}
        />
      ) : null}
    </View>
  );
};

export const PocketNotice: React.FC<{
  tone?: Tone;
  title?: string;
  message: string;
  icon?: PocketIconName;
}> = ({tone = 'info', title, message, icon}) => {
  const p = usePocketTheme();
  const {fg, bg} = toneColors(tone, p);
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 10,
        padding: 12,
        borderRadius: POCKET_RADIUS.md,
        backgroundColor: bg,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: withAlpha(fg, 0.25),
      }}>
      <View style={{marginTop: 1}}>
        <PocketIcon
          name={
            icon ?? (tone === 'danger' || tone === 'warning' ? 'alert' : 'info')
          }
          size={17}
          color={fg}
        />
      </View>
      <View style={{flex: 1}}>
        {title ? (
          <Text
            style={{
              color: fg,
              fontSize: 13,
              fontWeight: '700',
              marginBottom: 2,
            }}>
            {title}
          </Text>
        ) : null}
        <Text style={{color: p.textSecondary, fontSize: 12.5, lineHeight: 18}}>
          {message}
        </Text>
      </View>
    </View>
  );
};

export const PocketDivider: React.FC<{style?: StyleProp<ViewStyle>}> = ({
  style,
}) => {
  const p = usePocketTheme();
  return (
    <View
      style={[
        {height: StyleSheet.hairlineWidth, backgroundColor: p.border},
        style,
      ]}
    />
  );
};

export const PocketKeyValue: React.FC<{
  label: string;
  value: string;
  mono?: boolean;
}> = ({label, value, mono}) => {
  const p = usePocketTheme();
  return (
    <View style={{flexDirection: 'row', gap: 12, paddingVertical: 5}}>
      <Text style={{color: p.textMuted, fontSize: 12.5, width: 108}}>
        {label}
      </Text>
      <Text
        selectable
        style={{
          color: p.text,
          fontSize: 12.5,
          flex: 1,
          lineHeight: 18,
          fontFamily: mono ? 'Menlo' : undefined,
        }}>
        {value}
      </Text>
    </View>
  );
};

export const PocketSegmented: React.FC<{
  options: Array<{value: string; label: string}>;
  value: string;
  onChange: (value: string) => void;
}> = ({options, value, onChange}) => {
  const p = usePocketTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: p.surfaceInset,
        borderRadius: POCKET_RADIUS.md,
        padding: 3,
        gap: 3,
      }}>
      {options.map(option => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{selected: active}}
            style={{
              flex: 1,
              paddingVertical: 7,
              paddingHorizontal: 6,
              borderRadius: 9,
              alignItems: 'center',
              backgroundColor: active ? p.surfaceRaised : 'transparent',
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: active ? p.borderStrong : 'transparent',
            }}>
            <Text
              numberOfLines={1}
              style={{
                color: active ? p.text : p.textMuted,
                fontSize: 12.5,
                fontWeight: active ? '700' : '500',
              }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

export const PocketStatCard: React.FC<{
  label: string;
  value: string;
  icon?: PocketIconName;
  tone?: Tone;
  onPress?: () => void;
}> = ({label, value, icon, tone = 'neutral', onPress}) => {
  const p = usePocketTheme();
  const {fg, bg} = toneColors(tone, p);
  return (
    <PocketCard onPress={onPress} style={{flex: 1, padding: 13}}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 7,
          marginBottom: 7,
        }}>
        {icon ? (
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 8,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: bg,
            }}>
            <PocketIcon name={icon} size={13} color={fg} strokeWidth={2} />
          </View>
        ) : null}
        <Text
          numberOfLines={1}
          style={{color: p.textMuted, fontSize: 11.5, flex: 1}}>
          {label}
        </Text>
      </View>
      <Text
        numberOfLines={1}
        style={{
          color: p.text,
          fontSize: 18,
          fontWeight: '700',
          letterSpacing: -0.3,
        }}>
        {value}
      </Text>
    </PocketCard>
  );
};

// ---------------------------------------------------------------------------
// Bottom sheet modal
// ---------------------------------------------------------------------------

export const PocketModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
}> = ({visible, onClose, title, subtitle, children, footer, scroll = true}) => {
  const p = usePocketTheme();
  const insets = useSafeAreaInsets();
  const body = scroll ? (
    <ScrollView
      style={{flexGrow: 0}}
      contentContainerStyle={{
        paddingHorizontal: 18,
        paddingBottom: 12,
        gap: 12,
      }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  ) : (
    <View style={{paddingHorizontal: 18, paddingBottom: 12, gap: 12}}>
      {children}
    </View>
  );
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{flex: 1, justifyContent: 'flex-end'}}>
        <Pressable
          onPress={onClose}
          accessibilityLabel="Sluiten"
          style={[StyleSheet.absoluteFill, {backgroundColor: p.overlay}]}
        />
        <View
          style={{
            maxHeight: '90%',
            backgroundColor: p.surface,
            borderTopLeftRadius: POCKET_RADIUS.xxl,
            borderTopRightRadius: POCKET_RADIUS.xxl,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: p.borderStrong,
            paddingBottom: Math.max(insets.bottom, 12),
          }}>
          <View style={{alignItems: 'center', paddingTop: 9, paddingBottom: 4}}>
            <View
              style={{
                width: 38,
                height: 4,
                borderRadius: 2,
                backgroundColor: p.borderStrong,
              }}
            />
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingHorizontal: 18,
              paddingTop: 6,
              paddingBottom: 12,
            }}>
            <View style={{flex: 1}}>
              <Text
                style={{
                  color: p.text,
                  fontSize: 18,
                  fontWeight: '700',
                  letterSpacing: -0.2,
                }}>
                {title}
              </Text>
              {subtitle ? (
                <Text
                  style={{color: p.textMuted, fontSize: 12.5, marginTop: 2}}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <PocketIconButton
              icon="close"
              accessibilityLabel="Sluiten"
              onPress={onClose}
            />
          </View>
          {body}
          {footer ? (
            <View style={{paddingHorizontal: 18, paddingTop: 6, gap: 8}}>
              {footer}
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

/** Simple one-line/paragraph error banner. */
export const PocketErrorText: React.FC<{message?: string | null}> = ({
  message,
}) => {
  const p = usePocketTheme();
  if (!message) {
    return null;
  }
  return (
    <Text style={{color: p.danger, fontSize: 12.5, lineHeight: 18}}>
      {message}
    </Text>
  );
};

export const inputKeyboardType = (value: string): KeyboardTypeOptions =>
  value as KeyboardTypeOptions;
