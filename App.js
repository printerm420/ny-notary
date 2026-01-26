import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Dimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';

const { width } = Dimensions.get('window');

// ========== THEME CONFIG ==========
const COLORS = {
  primary: '#3B4CCA',
  primaryDark: '#2D3A9E',
  accent: '#FACC15',
  accentDark: '#EAB308',
  background: '#F1F5F9',
  white: '#FFFFFF',
  green: '#22C55E',
  greenDark: '#16A34A',
  textDark: '#1E293B',
  textMuted: '#64748B',
  border: '#E2E8F0',
  cardYellow: '#FEF3C7',
  cardYellowBorder: '#FDE68A',
};

export default function App() {
  const [currentScreen, setCurrentScreen] = useState('study');
  const [masteryScore, setMasteryScore] = useState(0);
  const [dailyStreak, setDailyStreak] = useState(0);
  const [totalTests, setTotalTests] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [answeredQuestions, setAnsweredQuestions] = useState(0);

  let [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const data = await AsyncStorage.getItem('@user_progress');
      if (data) {
        const parsed = JSON.parse(data);
        setMasteryScore(parsed.masteryScore || 0);
        setDailyStreak(parsed.dailyStreak || 0);
        setTotalTests(parsed.totalTests || 0);
        setCorrectAnswers(parsed.correctAnswers || 0);
        setAnsweredQuestions(parsed.answeredQuestions || 0);
      }
    } catch (error) {
      console.log('Error loading data:', error);
    }
  };

  if (!fontsLoaded) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      {currentScreen === 'study' ? (
        <StudyScreen
          masteryScore={masteryScore}
          dailyStreak={dailyStreak}
        />
      ) : (
        <StatsScreen
          masteryScore={masteryScore}
          totalTests={totalTests}
          correctAnswers={correctAnswers}
          answeredQuestions={answeredQuestions}
          dailyStreak={dailyStreak}
        />
      )}

      {/* Bottom Tab Bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={styles.tab}
          onPress={() => setCurrentScreen('study')}
        >
          <Text style={styles.tabIcon}>📚</Text>
          <Text style={[
            styles.tabLabel,
            currentScreen === 'study' && styles.tabLabelActive
          ]}>Study</Text>
          {currentScreen === 'study' && <View style={styles.tabDot} />}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tab}
          onPress={() => setCurrentScreen('stats')}
        >
          <Text style={styles.tabIcon}>📊</Text>
          <Text style={[
            styles.tabLabel,
            currentScreen === 'stats' && styles.tabLabelActive
          ]}>Stats</Text>
          {currentScreen === 'stats' && <View style={styles.tabDot} />}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// ========== STUDY SCREEN ==========
function StudyScreen({ masteryScore, dailyStreak }) {
  const days = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'];
  const dates = [8, 9, 10, 11, 12, 13, 14];
  const today = 3; // Sunday is highlighted

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>Study</Text>
          <TouchableOpacity style={styles.settingsBtn}>
            <Text style={styles.settingsIcon}>⚙️</Text>
          </TouchableOpacity>
        </View>

        {/* Calendar Week */}
        <View style={styles.calendarRow}>
          {days.map((day, index) => (
            <View key={day} style={styles.calendarDay}>
              <Text style={styles.calendarDayText}>{day}</Text>
              <View style={[
                styles.calendarDateCircle,
                index === today && styles.calendarDateCircleActive
              ]}>
                <Text style={[
                  styles.calendarDateText,
                  index === today && styles.calendarDateTextActive
                ]}>{dates[index]}</Text>
              </View>
            </View>
          ))}
          <View style={styles.streakBadge}>
            <Text style={styles.streakText}>{dailyStreak} days streak</Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity style={styles.unlockBtn}>
            <Text style={styles.unlockBtnText}>Unlock all</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.freeTestBtn}>
            <Text style={styles.freeTestBtnText}>Take a free test</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Exam Readiness Card */}
        <View style={styles.readinessCard}>
          <View style={styles.readinessLeft}>
            <View style={styles.progressRing}>
              <Text style={styles.progressText}>{masteryScore}%</Text>
            </View>
          </View>
          <View style={styles.readinessRight}>
            <Text style={styles.readinessTitle}>CA Notary Exam</Text>
            <Text style={styles.readinessSubtitle}>45 questions</Text>
          </View>
        </View>

        {/* Section Title */}
        <Text style={styles.sectionTitle}>CA Notary exam modes</Text>

        {/* Quiz Grid */}
        <View style={styles.quizGrid}>
          {/* Today's Question */}
          <TouchableOpacity style={[styles.quizCard, styles.quizCardYellow]}>
            <View style={styles.tryMeBadge}>
              <Text style={styles.tryMeText}>TRY ME!</Text>
            </View>
            <Text style={styles.quizCardTitle}>Today's</Text>
            <Text style={styles.quizCardTitle}>question</Text>
            <Text style={styles.quizCardIcon}>📅</Text>
          </TouchableOpacity>

          {/* Quick 10 Quiz */}
          <TouchableOpacity style={styles.quizCard}>
            <Text style={styles.quizCardSubtitle}>10 questions</Text>
            <Text style={styles.quizCardTitle}>quick exam</Text>
            <Text style={styles.quizCardNumber}>10</Text>
          </TouchableOpacity>

          {/* Random Exam */}
          <TouchableOpacity style={styles.quizCard}>
            <Text style={styles.quizCardTitle}>Random exam</Text>
            <Text style={styles.quizCardIcon}>🔀</Text>
          </TouchableOpacity>

          {/* Missed Questions */}
          <TouchableOpacity style={styles.quizCard}>
            <Text style={styles.quizCardTitle}>Missed</Text>
            <Text style={styles.quizCardTitle}>questions set</Text>
            <Text style={styles.quizCardIconRed}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Promo Card */}
        <TouchableOpacity style={styles.promoCard}>
          <View style={styles.promoContent}>
            <Text style={styles.promoTitle}>Pass your CA Notary Exam</Text>
            <Text style={styles.promoTitle}>with 100% assurance</Text>
            <TouchableOpacity style={styles.promoBtn}>
              <Text style={styles.promoBtnText}>Learn more</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.promoEmoji}>🏆</Text>
        </TouchableOpacity>

        <View style={{ height: 20 }} />
      </ScrollView>
    </View>
  );
}

// ========== STATS SCREEN ==========
function StatsScreen({ masteryScore, totalTests, correctAnswers, answeredQuestions, dailyStreak }) {
  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.statsHeader}>
        <Text style={styles.statsHeaderTitle}>Stats</Text>
        <View style={styles.statsHeaderRight}>
          <Text style={styles.passRateLabel}>Current pass rate</Text>
          <Text style={styles.passRateValue}>{masteryScore}%</Text>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Stats Summary Row */}
        <View style={styles.statsSummary}>
          <View style={styles.statsSummaryItem}>
            <Text style={styles.statsSummaryLabel}>Tests taken</Text>
            <View style={styles.statsDot} />
            <Text style={styles.statsSummaryValue}>{totalTests}%</Text>
          </View>
          <View style={styles.statsSummaryItem}>
            <Text style={styles.statsSummaryLabel}>Correct answers</Text>
            <View style={[styles.statsDot, { backgroundColor: COLORS.accent }]} />
            <Text style={styles.statsSummaryValue}>{correctAnswers}%</Text>
          </View>
          <View style={styles.statsSummaryItem}>
            <Text style={styles.statsSummaryLabel}>Questions taken</Text>
            <View style={[styles.statsDot, { backgroundColor: '#EF4444' }]} />
            <Text style={styles.statsSummaryValue}>{answeredQuestions}%</Text>
          </View>
        </View>

        {/* Rainbow Gauge */}
        <View style={styles.gaugeContainer}>
          <View style={styles.rainbowGauge}>
            <View style={[styles.gaugeArc, { backgroundColor: '#EF4444' }]} />
            <View style={[styles.gaugeArc, { backgroundColor: '#F97316' }]} />
            <View style={[styles.gaugeArc, { backgroundColor: '#FACC15' }]} />
            <View style={[styles.gaugeArc, { backgroundColor: '#84CC16' }]} />
            <View style={[styles.gaugeArc, { backgroundColor: '#22C55E' }]} />
          </View>
        </View>

        {/* Stats List */}
        <View style={styles.statsList}>
          <View style={styles.statsRow}>
            <Text style={styles.statsRowLabel}>Tests taken</Text>
            <Text style={styles.statsRowValue}>{totalTests}</Text>
          </View>
          <View style={styles.statsDivider} />

          <View style={styles.statsRow}>
            <Text style={styles.statsRowLabel}>Correct answers</Text>
            <Text style={styles.statsRowValue}>{correctAnswers}</Text>
          </View>
          <View style={styles.statsDivider} />

          <View style={styles.statsRow}>
            <Text style={styles.statsRowLabel}>Answered questions</Text>
            <Text style={styles.statsRowValue}>{answeredQuestions}</Text>
          </View>
          <View style={styles.statsDivider} />

          <View style={styles.statsRow}>
            <Text style={styles.statsRowLabel}>Longest streak</Text>
            <Text style={styles.statsRowValue}>{dailyStreak} days</Text>
          </View>
          <View style={styles.statsDivider} />

          <View style={styles.statsRow}>
            <Text style={styles.statsRowLabel}>Learned flashcard sets</Text>
            <Text style={styles.statsRowValue}>0</Text>
          </View>
        </View>

        {/* Promo Card */}
        <TouchableOpacity style={styles.promoCard}>
          <View style={styles.promoContent}>
            <Text style={styles.promoTitle}>Pass your CA Notary Exam</Text>
            <Text style={styles.promoTitle}>with 100% assurance</Text>
          </View>
          <Text style={styles.promoEmoji}>🏆</Text>
        </TouchableOpacity>

        <View style={{ height: 20 }} />
      </ScrollView>
    </View>
  );
}

// ========== STYLES ==========
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  screen: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },

  // ===== HEADER =====
  header: {
    backgroundColor: COLORS.primary,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 32,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
  },
  settingsBtn: {
    padding: 8,
  },
  settingsIcon: {
    fontSize: 24,
  },

  // ===== CALENDAR =====
  calendarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  calendarDay: {
    alignItems: 'center',
    marginRight: 8,
  },
  calendarDayText: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.7)',
    fontFamily: 'Inter_500Medium',
    marginBottom: 6,
  },
  calendarDateCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  calendarDateCircleActive: {
    backgroundColor: COLORS.white,
  },
  calendarDateText: {
    fontSize: 14,
    color: COLORS.white,
    fontFamily: 'Inter_600SemiBold',
  },
  calendarDateTextActive: {
    color: COLORS.primary,
  },
  streakBadge: {
    marginLeft: 'auto',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  streakText: {
    fontSize: 11,
    color: COLORS.white,
    fontFamily: 'Inter_500Medium',
  },

  // ===== ACTION BUTTONS =====
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  unlockBtn: {
    flex: 1,
    backgroundColor: COLORS.accent,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  unlockBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
  },
  freeTestBtn: {
    flex: 1,
    backgroundColor: COLORS.white,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  freeTestBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    color: COLORS.textDark,
  },

  // ===== READINESS CARD =====
  readinessCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 24,
  },
  readinessLeft: {
    marginRight: 16,
  },
  progressRing: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 6,
    borderColor: 'rgba(255,255,255,0.3)',
    borderTopColor: COLORS.accent,
    borderRightColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressText: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
  },
  readinessRight: {
    flex: 1,
  },
  readinessTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
    marginBottom: 4,
  },
  readinessSubtitle: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    color: 'rgba(255,255,255,0.7)',
  },

  // ===== SECTION TITLE =====
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
    marginBottom: 16,
  },

  // ===== QUIZ GRID =====
  quizGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  quizCard: {
    width: (width - 44) / 2,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 16,
    minHeight: 120,
    justifyContent: 'flex-end',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  quizCardYellow: {
    backgroundColor: COLORS.cardYellow,
    borderWidth: 1,
    borderColor: COLORS.cardYellowBorder,
  },
  tryMeBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tryMeText: {
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
  },
  quizCardTitle: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    color: COLORS.textDark,
    lineHeight: 22,
  },
  quizCardSubtitle: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textMuted,
    marginBottom: 2,
  },
  quizCardIcon: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    fontSize: 28,
  },
  quizCardIconRed: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    fontSize: 24,
    color: '#EF4444',
    fontWeight: 'bold',
  },
  quizCardNumber: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    fontSize: 32,
    fontFamily: 'Inter_700Bold',
    color: COLORS.primary,
  },

  // ===== PROMO CARD =====
  promoCard: {
    backgroundColor: COLORS.green,
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 24,
  },
  promoContent: {
    flex: 1,
  },
  promoTitle: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
    lineHeight: 24,
  },
  promoBtn: {
    backgroundColor: COLORS.greenDark,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 12,
    alignSelf: 'flex-start',
  },
  promoBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
    color: COLORS.white,
  },
  promoEmoji: {
    fontSize: 48,
    marginLeft: 10,
  },

  // ===== STATS HEADER =====
  statsHeader: {
    backgroundColor: COLORS.white,
    paddingTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  statsHeaderTitle: {
    fontSize: 32,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
  },
  statsHeaderRight: {
    alignItems: 'flex-end',
  },
  passRateLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textMuted,
  },
  passRateValue: {
    fontSize: 24,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
  },

  // ===== STATS SUMMARY =====
  statsSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  statsSummaryItem: {
    alignItems: 'center',
  },
  statsSummaryLabel: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textMuted,
    marginBottom: 6,
  },
  statsDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    marginBottom: 6,
  },
  statsSummaryValue: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
  },

  // ===== GAUGE =====
  gaugeContainer: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  rainbowGauge: {
    flexDirection: 'row',
    gap: 4,
  },
  gaugeArc: {
    width: 50,
    height: 24,
    borderTopLeftRadius: 50,
    borderTopRightRadius: 50,
  },

  // ===== STATS LIST =====
  statsList: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
  },
  statsRowLabel: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textDark,
  },
  statsRowValue: {
    fontSize: 15,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
  },
  statsDivider: {
    height: 1,
    backgroundColor: COLORS.border,
  },

  // ===== TAB BAR =====
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingBottom: 8,
    paddingTop: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  tabIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  tabLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textMuted,
  },
  tabLabelActive: {
    color: COLORS.primary,
  },
  tabDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.primary,
    marginTop: 4,
  },
});
