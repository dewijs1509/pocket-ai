import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import type {StyleProp, ViewStyle} from 'react-native';

import LinearGradient from 'react-native-linear-gradient';
import Svg, {Path} from 'react-native-svg';

import {usePocketTheme} from '../../hooks/usePocketTheme';

/**
 * POCKET AI mark: a rounded tile with a stylised pocket/portal cut and a
 * spark. Drawn in SVG so it stays crisp at every app-icon and in-app size.
 */
export const PocketMark: React.FC<{size?: number}> = ({size = 44}) => {
  const p = usePocketTheme();
  return (
    <LinearGradient
      colors={[p.accent, p.accentSecondary]}
      start={{x: 0, y: 0}}
      end={{x: 1, y: 1}}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Svg
        width={size * 0.62}
        height={size * 0.62}
        viewBox="0 0 48 48"
        fill="none">
        <Path
          d="M10 12a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v11a13 13 0 0 1-26 0V12Z"
          stroke="#FFFFFF"
          strokeWidth={3.2}
          strokeLinejoin="round"
        />
        <Path
          d="M24 31.5v7.5M15.5 41h17"
          stroke="#FFFFFF"
          strokeWidth={3.2}
          strokeLinecap="round"
        />
        <Path
          d="M24 15.5l1.9 4.8 4.8 1.9-4.8 1.9-1.9 4.8-1.9-4.8-4.8-1.9 4.8-1.9 1.9-4.8Z"
          fill="#FFFFFF"
        />
      </Svg>
    </LinearGradient>
  );
};

export const PocketWordmark: React.FC<{
  size?: 'small' | 'medium' | 'large';
  style?: StyleProp<ViewStyle>;
}> = ({size = 'medium', style}) => {
  const p = usePocketTheme();
  const fontSize = size === 'small' ? 15 : size === 'large' ? 27 : 19;
  const markSize = size === 'small' ? 26 : size === 'large' ? 42 : 32;
  return (
    <View
      style={[
        {flexDirection: 'row', alignItems: 'center', gap: markSize * 0.24},
        style,
      ]}>
      <PocketMark size={markSize} />
      <View style={{flexDirection: 'row', alignItems: 'baseline', gap: 5}}>
        <Text
          style={{
            color: p.text,
            fontSize,
            fontWeight: '800',
            letterSpacing: fontSize * 0.11,
          }}>
          POCKET
        </Text>
        <Text
          style={{
            color: p.accent,
            fontSize: fontSize * 0.78,
            fontWeight: '800',
            letterSpacing: fontSize * 0.06,
          }}>
          AI
        </Text>
      </View>
    </View>
  );
};

export const PocketTagline: React.FC<{style?: StyleProp<ViewStyle>}> = ({
  style,
}) => {
  const p = usePocketTheme();
  return (
    <Text
      style={[
        {
          color: p.textMuted,
          fontSize: 10.5,
          fontWeight: '700',
          letterSpacing: 1.8,
        },
        style,
      ]}>
      YOUR AI. YOUR MODELS. YOUR WORLD.
    </Text>
  );
};

export const pocketLogoStyles = StyleSheet.create({});
