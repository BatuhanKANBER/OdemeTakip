import React from 'react';
import { View, type DimensionValue } from 'react-native';

export interface ProgressSegment {
  /** 0–1 arası pay. */
  readonly ratio: number;
  readonly color: string;
}

export interface ProgressBarProps {
  readonly segments: ReadonlyArray<ProgressSegment>;
  readonly trackColor: string;
  readonly height?: number;
  readonly accessibilityLabel: string;
}

const toWidth = (ratio: number): DimensionValue => `${Math.round(Math.min(Math.max(ratio, 0), 1) * 1000) / 10}%`;

/** Bir veya birden fazla dilimli ilerleme çubuğu; toplam %100'ü aşamaz. */
export function ProgressBar({ segments, trackColor, height = 10, accessibilityLabel }: ProgressBarProps): React.JSX.Element {
  const total = segments.reduce((sum, segment) => sum + Math.max(segment.ratio, 0), 0);
  // Toplam 1'i aşarsa dilimler oransal olarak sığdırılır.
  const scale = total > 1 ? total : 1;

  return (
    <View
      style={{ flexDirection: 'row', height, borderRadius: height / 2, overflow: 'hidden', backgroundColor: trackColor }}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(total, 1) * 100) }}
    >
      {segments.map((segment, index) => (
        <View key={index} style={{ height: '100%', width: toWidth(segment.ratio / scale), backgroundColor: segment.color }} />
      ))}
    </View>
  );
}
