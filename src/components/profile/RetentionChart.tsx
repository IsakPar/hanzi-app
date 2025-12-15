import React from 'react';
import { View, Dimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { RETENTION_DATA } from '../../data/mock';

const { width } = Dimensions.get('window');

export function RetentionChart() {
  const data = RETENTION_DATA;
  const max = 100;
  const min = 80;
  const h = 60;
  const w = width / 2 - 60;
  
  const points = data.map((val, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((val - min) / (max - min)) * h;
    return `${x},${y}`;
  }).join(' ');

  return (
    <View style={{ height: h, justifyContent: 'center' }}>
      <Svg height={h} width={w}>
        <Path
          d={`M ${points}`}
          fill="none"
          stroke="#4F46E5"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

