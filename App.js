import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  Platform,
} from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { Ionicons } from '@expo/vector-icons';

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
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} translucent={false} />
      <View style={styles.container}>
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
            <Ionicons
              name={currentScreen === 'study' ? 'book' : 'book-outline'}
              size={24}
              color={currentScreen === 'study' ? COLORS.primary : COLORS.textMuted}
            />
            <Text style={[
              styles.tabLabel,
              currentScreen === 'study' && styles.tabLabelActive
            ]}>Study</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tab}
            onPress={() => setCurrentScreen('stats')}
          >
            <Ionicons
              name={currentScreen === 'stats' ? 'stats-chart' : 'stats-chart-outline'}
              size={24}
              color={currentScreen === 'stats' ? COLORS.primary : COLORS.textMuted}
            />
            <Text style={[
              styles.tabLabel,
              currentScreen === 'stats' && styles.tabLabelActive
            ]}>Stats</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaProvider>
  );
}

// ========== STUDY SCREEN ==========
function StudyScreen({ masteryScore, dailyStreak }) {
  const days = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'];
  const dates = [8, 9, 10, 11, 12, 13, 14];
  const today = 3;

  return (
    <View style={styles.screen}>
      {/* Blue Header Background - extends to status bar */}
      <SafeAreaView style={styles.headerSafeArea} edges={['top']}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Text style={styles.headerTitle}>Study</Text>
            <TouchableOpacity style={styles.settingsBtn}>
              <Ionicons name="options-outline" size={24} color={COLORS.white} />
            </TouchableOpacity>
          </View>

          {/* Streak Text */}
          <Text style={styles.streakText}> {dailyStreak} days streak</Text>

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
          </View>

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            <TouchableOpacity style={styles.unlockBtn}>
              <View style={styles.unlockBtnContent}>
                <Text style={styles.unlockBtnText}>Unlock all</Text>
                <View style={styles.unlockIconBadge}>
                  <Ionicons name="lock-open" size={20} color={COLORS.textDark} />
                </View>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.freeTestBtn}>
              <Text style={styles.freeTestBtnText}>Take a free test</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Exam Readiness Card */}
        <View style={styles.readinessCard}>
          <View style={styles.readinessLeft}>
            <View style={styles.progressRing}>
              <Text style={styles.progressText}>{masteryScore}%</Text>
            </View>
          </View>
          <View style={styles.readinessRight}>
            <Text style={styles.readinessTitle}>Notary: Readiness Score</Text>
            <Text style={styles.readinessSubtitle}>45 questions</Text>
          </View>
        </View>

        {/* Section Title */}
        <Text style={styles.sectionTitle}>California Notary Exam</Text>

        {/* Quiz Grid */}
        <View style={styles.quizGrid}>
          {/* Today's Question */}
          <TouchableOpacity style={[styles.quizCard, styles.quizCardYellow]}>
            <View style={styles.tryMeBadge}>
              <Text style={styles.tryMeText}>TRY ME!</Text>
            </View>
            <Text style={styles.quizCardTitle}>Today's</Text>
            <Text style={styles.quizCardTitle}>question</Text>
            <View style={styles.quizCardIconContainer}>
              <Ionicons name="calendar" size={28} color={COLORS.primary} />
            </View>
          </TouchableOpacity>

          {/* Quick 10 Quiz */}
          <TouchableOpacity style={styles.quizCard}>
            <Text style={styles.quizCardSubtitle}>10 questions</Text>
            <Text style={styles.quizCardTitle}>Quick Exam</Text>
            <Text style={styles.quizCardNumber}>10</Text>
          </TouchableOpacity>

          {/* Random Exam */}
          <TouchableOpacity style={styles.quizCard}>
            <Text style={styles.quizCardTitle}>Random Set</Text>
            <Text style={styles.quizCardTitle}>Exam</Text>
            <View style={styles.quizCardIconContainer}>
              <Ionicons name="shuffle" size={28} color={COLORS.primary} />
            </View>
          </TouchableOpacity>

          {/* Missed Questions */}
          <TouchableOpacity style={styles.quizCard}>
            <Text style={styles.quizCardTitle}>Missed </Text>
            <Text style={styles.quizCardTitle}>Questions Set</Text>
            <View style={styles.quizCardIconContainer}>
              <Ionicons name="close" size={28} color="#EF4444" />
            </View>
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

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

// ========== STATS SCREEN ==========
function StatsScreen({ masteryScore, totalTests, correctAnswers, answeredQuestions, dailyStreak }) {
  return (
    <View style={styles.screen}>
      {/* Header */}
      <SafeAreaView style={styles.statsHeaderSafeArea} edges={['top']}>
        <View style={styles.statsHeader}>
          <Text style={styles.statsHeaderTitle}>Stats</Text>
          {/* Progress Bar */}
          <View style={styles.passRateContainer}>
            <View style={styles.passRateRow}>
              <Text style={styles.passRateLabel}>Current pass rate</Text>
              <Text style={styles.passRateValue}>{masteryScore}%</Text>
            </View>
            <View style={styles.progressBarTrack}>
              <View style={[styles.progressBarFill, { width: `${Math.max(masteryScore, 2)}%` }]} />
            </View>
          </View>
        </View>
      </SafeAreaView>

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

        {/* Rainbow Gauge - 3 nested arcs */}
        <View style={styles.gaugeContainer}>
          <View style={styles.gaugeWrapper}>
            {/* Blue outer arc */}
            <View style={styles.gaugeArcOuter} />
            {/* Yellow middle arc */}
            <View style={styles.gaugeArcMiddle} />
            {/* Red inner arc */}
            <View style={styles.gaugeArcInner} />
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
            <TouchableOpacity style={styles.promoBtn}>
              <Text style={styles.promoBtnText}>Learn more</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.promoEmoji}>🏆</Text>
        </TouchableOpacity>

        <View style={{ height: 24 }} />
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
    backgroundColor: COLORS.background,
  },
  screen: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },

  // ===== HEADER =====
  headerSafeArea: {
    backgroundColor: COLORS.primary,
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingTop: 12,
    paddingHorizontal: 16,
    paddingBottom: 28,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 32,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
  },
  settingsBtn: {
    padding: 8,
  },

  // ===== CALENDAR =====
  calendarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 26,
  },
  calendarDay: {
    flex: 1,
    alignItems: 'center',
  },
  calendarDayText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    fontFamily: 'Inter_500Medium',
    marginBottom: 8,
  },
  calendarDateCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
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
  streakText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.75)',
    fontFamily: 'Inter_500Medium',
    marginBottom: 12,
    marginLeft: 'auto',
  },

  // ===== ACTION BUTTONS =====
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  unlockBtn: {
    flex: 1.2,
    backgroundColor: COLORS.accent,
    paddingVertical: 18,
    minHeight: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockBtnText: {
    fontSize: 17,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
  },
  unlockBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockIconBadge: {
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(15,23,42,0.06)',
  },
  freeTestBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingVertical: 18,
    minHeight: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  freeTestBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    color: COLORS.white,
  },

  // ===== READINESS CARD =====
  readinessCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 26,
  },
  readinessLeft: {
    marginRight: 16,
  },
  progressRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 8,
    borderColor: 'rgba(255,255,255,0.3)',
    borderTopColor: COLORS.accent,
    borderRightColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressText: {
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
  },
  readinessRight: {
    flex: 1,
  },
  readinessTitle: {
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
    marginBottom: 4,
  },
  readinessSubtitle: {
    fontSize: 15,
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
    fontSize: 17.5,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
    lineHeight: 22,
  },
  quizCardSubtitle: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textMuted,
    marginBottom: 2,
  },
  quizCardIconContainer: {
    position: 'absolute',
    bottom: 12,
    right: 12,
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
  statsHeaderSafeArea: {
    backgroundColor: COLORS.primary,
  },
  statsHeader: {
    backgroundColor: COLORS.primary,
    paddingTop: 8,
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  statsHeaderTitle: {
    fontSize: 32,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
    marginBottom: 16,
  },
  passRateContainer: {
    width: '100%',
  },
  passRateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  passRateLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    color: 'rgba(255,255,255,0.8)',
  },
  passRateValue: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
    borderRadius: 4,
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
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    color: COLORS.textDark,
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
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
  },

  // ===== GAUGE =====
  gaugeContainer: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  gaugeWrapper: {
    width: 240,
    height: 130,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  gaugeArcOuter: {
    position: 'absolute',
    bottom: 0,
    width: 240,
    height: 120,
    borderTopLeftRadius: 120,
    borderTopRightRadius: 120,
    borderWidth: 24,
    borderBottomWidth: 0,
    borderColor: 'rgba(59, 76, 202, 0.3)',
  },
  gaugeArcMiddle: {
    position: 'absolute',
    bottom: 0,
    width: 192,
    height: 96,
    borderTopLeftRadius: 96,
    borderTopRightRadius: 96,
    borderWidth: 24,
    borderBottomWidth: 0,
    borderColor: 'rgba(250, 204, 21, 0.4)',
  },
  gaugeArcInner: {
    position: 'absolute',
    bottom: 0,
    width: 144,
    height: 72,
    borderTopLeftRadius: 72,
    borderTopRightRadius: 72,
    borderWidth: 24,
    borderBottomWidth: 0,
    borderColor: 'rgba(239, 68, 68, 0.35)',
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
    paddingVertical: 18,
  },
  statsRowLabel: {
    fontSize: 17,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textDark,
  },
  statsRowValue: {
    fontSize: 17,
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
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    paddingTop: 12,
    borderTopWidth: 0,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textMuted,
    marginTop: 4,
  },
  tabLabelActive: {
    color: COLORS.primary,
  },
});
