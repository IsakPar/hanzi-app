import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { ScreenWrapper } from '../components/ScreenWrapper';
import { colors, typography, spacing, borderRadius, shadows } from '../theme';
import { Settings, ChevronRight, Zap } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { RetentionChart } from '../components/profile/RetentionChart';
import { SkillRadar } from '../components/profile/SkillRadar';
import { VocabFunnel } from '../components/profile/VocabFunnel';
import { ActivityHeatmap } from '../components/profile/ActivityHeatmap';

const { width } = Dimensions.get('window');

export default function ProfileScreen() {
  return (
    <ScreenWrapper>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        {/* Header Profile */}
        <View style={styles.header}>
          <View style={styles.profileHeader}>
             <View style={styles.avatarContainer}>
               <View style={styles.avatarGradient}>
                 <LinearGradient
                    colors={['#EEF2FF', '#C7D2FE']}
                    style={styles.avatarFill}
                 >
                    <Text style={{fontSize: 40}}>👨‍🎓</Text>
                 </LinearGradient>
               </View>
               <TouchableOpacity style={styles.settingsBtn}>
                  <Settings size={24} color={colors.textSecondary} />
               </TouchableOpacity>
             </View>
             <View style={styles.profileText}>
                <Text style={styles.name}>Isak Parild</Text>
                <Text style={styles.joined}>Scholar Level 12</Text>
             </View>
          </View>
        </View>

        {/* 1. Memory Health (Retention) */}
        <View style={styles.section}>
           <Text style={styles.sectionTitle}>Memory Health</Text>
           <LinearGradient
             colors={['#F0F9FF', '#E0F2FE']}
             style={styles.wideCard}
           >
              <View style={styles.cardRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardLabel}>Retention Rate</Text>
                  <Text style={styles.cardBigValue}>95%</Text>
                  <Text style={styles.cardSub}>Perfect recall zone</Text>
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                   <RetentionChart />
                </View>
              </View>
           </LinearGradient>
        </View>

        {/* 2. Balanced Scholar (Radar) */}
        <View style={styles.section}>
           <Text style={styles.sectionTitle}>Skill Balance</Text>
           <View style={styles.rowContainer}>
              <View style={[styles.halfCard, { flex: 1.2 }]}>
                <SkillRadar />
              </View>
              <View style={[styles.halfCard, { flex: 0.8, justifyContent: 'center', gap: 12 }]}>
                 <View>
                   <Text style={styles.statLabel}>Strongest</Text>
                   <Text style={[styles.statValueSmall, { color: colors.primary }]}>Grammar</Text>
                 </View>
                 <View>
                   <Text style={styles.statLabel}>Weakest</Text>
                   <Text style={[styles.statValueSmall, { color: colors.warning }]}>Speaking</Text>
                 </View>
              </View>
           </View>
        </View>

        {/* 3. Vocab Funnel */}
        <View style={styles.section}>
           <Text style={styles.sectionTitle}>Vocabulary Velocity</Text>
           <VocabFunnel />
        </View>

        {/* 4. True Consistency (Heatmap - Weekly Grid) */}
        <View style={styles.section}>
           <View style={styles.sectionHeader}>
             <Text style={styles.sectionTitleNoPad}>Immersion & Consistency</Text>
             <View style={styles.streakBadge}>
               <Zap size={14} color="#DC2626" fill="#DC2626" />
               <Text style={styles.streakText}>12 Day Streak</Text>
             </View>
           </View>
           <ActivityHeatmap />
        </View>

        {/* 5. Menu Items */}
        <View style={styles.menuContainer}>
           {['Subscription', 'App Settings', 'Help & Support', 'Log Out'].map((item, i) => (
             <TouchableOpacity key={item} style={[styles.menuItem, i === 3 && { borderBottomWidth: 0 }]} activeOpacity={0.7}>
                <View style={styles.menuRow}>
                   <Text style={[styles.menuText, i===3 && { color: colors.error }]}>{item}</Text>
                   <ChevronRight size={20} color={colors.textTertiary} />
                </View>
             </TouchableOpacity>
           ))}
        </View>
        
        <View style={{height: 40}} />
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 100,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    marginBottom: spacing.lg,
  },
  profileHeader: {
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: spacing.md,
  },
  avatarGradient: {
    width: 100,
    height: 100,
    borderRadius: 50,
    padding: 3,
    backgroundColor: 'white',
    ...shadows.md,
  },
  avatarFill: {
    flex: 1,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsBtn: {
    position: 'absolute',
    top: 0,
    right: -10,
    backgroundColor: colors.surface,
    padding: 8,
    borderRadius: 20,
    ...shadows.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  profileText: {
    alignItems: 'center',
  },
  name: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  joined: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
  },

  // Titles
  section: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  sectionTitleNoPad: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  
  // 1. Wide Card (Retention)
  wideCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: '#BFDBFE', // Blue 200
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardLabel: {
    fontSize: 14,
    color: '#1E40AF',
    fontWeight: '600',
    marginBottom: 4,
  },
  cardBigValue: {
    fontSize: 32,
    fontWeight: '800',
    color: '#1E3A8A',
    marginBottom: 4,
  },
  cardSub: {
    fontSize: 12,
    color: '#60A5FA',
    fontWeight: '500',
  },

  // 2. Radar & Balance
  rowContainer: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  halfCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  statLabel: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
    marginBottom: 2,
  },
  statValueSmall: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },

  // 4. Heatmap (Weekly Grid)
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    gap: 4,
  },
  streakText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
  },

  // 5. Menu
  menuContainer: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
    overflow: 'hidden',
  },
  menuItem: {
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    backgroundColor: colors.surface,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  menuText: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.textPrimary,
  },
});
