import React from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { FONT_FAMILY } from '../../theme/durusTheme';
import { containsArabic } from '../../utils/catalogMerge';

interface MixedTextProps {
  children: string;
  style?: StyleProp<TextStyle>;
  weight?: 'regular' | 'medium' | 'bold';
  numberOfLines?: number;
}

export function MixedText({
  children,
  style,
  weight = 'regular',
  numberOfLines,
}: MixedTextProps) {
  const isArabic = containsArabic(children);
  const fontFamily =
    weight === 'bold'
      ? FONT_FAMILY.bold
      : weight === 'medium'
      ? FONT_FAMILY.medium
      : FONT_FAMILY.regular;

  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        {
          fontFamily,
          writingDirection: isArabic ? 'rtl' : 'ltr',
          textAlign: isArabic ? 'right' : 'left',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
