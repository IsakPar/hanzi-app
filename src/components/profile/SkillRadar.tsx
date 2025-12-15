import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Polygon, Line, Circle } from 'react-native-svg';
import { colors } from '../../theme';
import { SKILL_DATA } from '../../data/mock';

export function SkillRadar() {
  const size = 120;
  const center = size / 2;
  const radius = size / 2 - 20; 
  
  const getPoint = (value: number, angle: number) => {
    const r = (value / 100) * radius;
    const x = center + r * Math.cos(angle);
    const y = center + r * Math.sin(angle);
    return `${x},${y}`;
  };

  // Angles: Top, Right, Bottom, Left
  const angles = [-Math.PI/2, 0, Math.PI/2, Math.PI];
  
  const dataPoints = [
    getPoint(SKILL_DATA.reading, angles[0]),
    getPoint(SKILL_DATA.listening, angles[1]),
    getPoint(SKILL_DATA.speaking, angles[2]),
    getPoint(SKILL_DATA.grammar, angles[3]),
  ].join(' ');

  const bgPoints = [
    getPoint(100, angles[0]),
    getPoint(100, angles[1]),
    getPoint(100, angles[2]),
    getPoint(100, angles[3]),
  ].join(' ');

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', height: 150 }}>
      <Svg height={size} width={size} style={{ overflow: 'visible' }}>
        {/* Background Diamond */}
        <Polygon points={bgPoints} stroke={colors.border} strokeWidth="1" fill="#F9FAFB" />
        <Line x1={center} y1={10} x2={center} y2={size - 10} stroke={colors.border} strokeDasharray="4,4" />
        <Line x1={10} y1={center} x2={size - 10} y2={center} stroke={colors.border} strokeDasharray="4,4" />
        
        {/* Data Shape */}
        <Polygon points={dataPoints} fill="rgba(79, 70, 229, 0.2)" stroke="#4F46E5" strokeWidth="2" />
        
        {/* Dots */}
        {angles.map((a, i) => {
           const val = Object.values(SKILL_DATA)[i];
           const [px, py] = getPoint(val, a).split(',');
           return <Circle key={i} cx={px} cy={py} r="4" fill="#4F46E5" />;
        })}
      </Svg>
      
      {/* Labels */}
      <Text style={[styles.radarLabel, { top: 0, alignSelf: 'center' }]}>Read</Text>
      <Text style={[styles.radarLabel, { right: -10, top: 65 }]}>Listen</Text>
      <Text style={[styles.radarLabel, { bottom: 0, alignSelf: 'center' }]}>Speak</Text>
      <Text style={[styles.radarLabel, { left: -15, top: 65 }]}>Grammar</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  radarLabel: {
    position: 'absolute',
    fontSize: 10,
    color: colors.textSecondary,
    fontWeight: '600',
  },
});

