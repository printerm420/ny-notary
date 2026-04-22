import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  Platform,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { Ionicons } from '@expo/vector-icons';
import Purchases, { LOG_LEVEL } from 'react-native-purchases';
import RevenueCatUI from 'react-native-purchases-ui';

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
  red: '#EF4444',
  textDark: '#1E293B',
  textMuted: '#64748B',
  border: '#E2E8F0',
  cardYellow: '#FEF3C7',
  cardYellowBorder: '#FDE68A',
};

// ========== EXTERNAL LINKS ==========
const APPLE_EULA_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
const PRIVACY_POLICY_URL = 'https://various-golf-5ef.notion.site/NY-Notary-Privacy-Policy-3044715154f580a691fec105e785b0b2?pvs=74';

// ========== REVENUECAT CONFIG ==========
const REVENUECAT_API_KEY = 'appl_NtHKcfyhEtfiUTNSWDggFqyCrft';
const ENTITLEMENT_ID = 'NY Notary Prep Pro';

// ========== HELPERS ==========
const getDateStr = (d) => d.toISOString().split('T')[0];
const getToday = () => getDateStr(new Date());
const getWeekDays = () => {
  const now = new Date();
  const day = now.getDay();
  const mon = new Date(now);
  mon.setDate(now.getDate() - ((day + 6) % 7));
  const days = [];
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  for (let i = 0; i < 7; i++) {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    days.push({ label: labels[i], date: d.getDate(), dateStr: getDateStr(d), isToday: getDateStr(d) === getToday() });
  }
  return days;
};
const calcStreak = (studiedDays) => {
  if (!studiedDays || studiedDays.length === 0) return 0;
  const sorted = [...new Set(studiedDays)].sort().reverse();
  const today = getToday();
  const yesterday = getDateStr(new Date(Date.now() - 86400000));
  if (sorted[0] !== today && sorted[0] !== yesterday) return 0;
  let streak = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1]);
    const curr = new Date(sorted[i]);
    const diff = (prev - curr) / 86400000;
    if (diff === 1) streak++;
    else break;
  }
  return streak;
};
const shuffleArray = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

// Helper to get all question IDs from a topic (including all chapters)
const getTopicQuestionIds = (topic) => {
  if (!topic.chapters) return [];
  return topic.chapters.flatMap(chapter => chapter.questionIds || []);
};

// ========== TOPICS DATA (grouped by NY Notary Handbook chapters) ==========
const TOPICS = [
  { 
    id: 1, 
    title: "Appointments & Qualifications", 
    icon: "person-add", 
    isFree: true,
    chapters: [
      { id: 101, title: "Eligibility & Terms", questionIds: [1, 2, 3, 16, 21, 49, 201, 202, 203, 230, 251, 252, 278] },
      { id: 102, title: "Jurisdiction & Commission", questionIds: [4, 42, 114, 164, 208, 232, 254, 280] }
    ]
  },
  { 
    id: 2, 
    title: "Notarial Fees & Rules", 
    icon: "cash", 
    isFree: false,
    chapters: [
      { id: 201, title: "Statutory Fees", questionIds: [5, 6, 32, 58, 72, 122, 172, 204, 207, 212, 229, 239, 241, 256] },
      { id: 202, title: "Legal Restrictions", questionIds: [7, 22, 40, 71, 95, 139, 189, 210, 222, 233, 257, 281, 282, 283] }
    ]
  },
  { 
    id: 3, 
    title: "Identification & Presence", 
    icon: "card", 
    isFree: false,
    chapters: [
      { id: 301, title: "Proper ID Standards", questionIds: [8, 18, 54, 76, 84, 105, 129, 143, 155, 179, 180, 182, 193, 216, 237, 271, 273] },
      { id: 302, title: "Personal Appearance", questionIds: [29, 48, 68, 79, 94, 104, 119, 120, 126, 138, 148, 176, 235, 246, 248, 260, 272] },
      { id: 303, title: "Credible & Subscribing Witnesses", questionIds: [53, 63, 64, 65, 85, 86, 114, 125, 131, 199, 209, 210, 211, 214, 231, 261] }
    ]
  },
  { 
    id: 4, 
    title: "Acknowledgments & Jurats", 
    icon: "document-text", 
    isFree: false,
    chapters: [
      { id: 401, title: "The Acknowledgment", questionIds: [10, 38, 60, 74, 80, 96, 120, 121, 124, 127, 150, 177, 200, 213, 227, 228, 238, 266, 267, 269, 276] },
      { id: 402, title: "Oaths, Jurats & Affirmations", questionIds: [11, 20, 36, 48, 55, 59, 88, 107, 140, 183, 190, 194, 213, 217, 218, 226, 247, 253, 270] },
      { id: 403, title: "Other Notarial Acts", questionIds: [24, 56, 92, 106, 111, 234, 236, 238, 240, 242, 258, 274, 275] }
    ]
  },
  { 
    id: 5, 
    title: "Misconduct & Penalties", 
    icon: "warning", 
    isFree: false,
    chapters: [
      { id: 501, title: "Crimes & Violations", questionIds: [17, 31, 37, 41, 57, 60, 67, 82, 87, 103, 153, 216, 218, 231, 240, 263, 264, 265] },
      { id: 502, title: "Liability & Damages", questionIds: [44, 50, 125, 134, 147, 171, 206, 214, 220, 244, 245, 255, 259, 275] },
      { id: 503, title: "Commission Revocation", questionIds: [23, 34, 99, 102, 115, 137, 226, 249, 250, 268, 284] }
    ]
  },
  { 
    id: 6, 
    title: "Official Documents & Procedures", 
    icon: "book", 
    isFree: false,
    chapters: [
      { id: 601, title: "The Notary Seal/Stamp", questionIds: [13, 27, 61, 66, 73, 75, 79, 83, 97, 144, 161, 162, 194, 208, 213, 224, 225, 262] },
      { id: 602, title: "Journal & Records", questionIds: [25, 29, 38, 62, 72, 77, 82, 87, 88, 89, 108, 113, 116, 185, 186, 219, 221, 223, 255] },
      { id: 603, title: "Certificates & Signatures", questionIds: [14, 33, 35, 45, 61, 80, 81, 96, 107, 116, 117, 133, 145, 166, 167, 181, 195, 240, 263, 277, 279] }
    ]
  }
];

// ========== PURE RN PROGRESS COMPONENTS (no SVG) ==========

// Clean minimal progress circle - Apple Health style
function ProgressCircle({ percent, size = 84 }) {
  const p = Math.min(Math.max(percent, 0), 100);
  return (
    <View style={{ 
      width: size, 
      height: size, 
      borderRadius: size / 2, 
      backgroundColor: 'rgba(255,255,255,0.15)',
      justifyContent: 'center', 
      alignItems: 'center',
      borderWidth: 3,
      borderColor: p > 0 ? '#FACC15' : 'rgba(255,255,255,0.25)',
    }}>
      <Text style={{ fontSize: 22, fontFamily: 'Inter_700Bold', color: '#FFFFFF' }}>{p}%</Text>
    </View>
  );
}

// Semi-circle gauge arcs using per-side border coloring
function GaugeArcs({ outerPct, middlePct, innerPct }) {
  const renderArc = (arcWidth, arcHeight, dimColor, brightColor, pct) => {
    const borderW = 22;
    // 3 visible sides: left (0-33%), top (33-66%), right (66-100%)
    return (
      <View style={{
        position: 'absolute', bottom: 0, width: arcWidth, height: arcHeight, alignSelf: 'center',
        borderTopLeftRadius: arcWidth / 2, borderTopRightRadius: arcWidth / 2,
        borderWidth: borderW, borderBottomWidth: 0,
        borderLeftColor: pct > 0 ? brightColor : dimColor,
        borderTopColor: pct > 33 ? brightColor : dimColor,
        borderRightColor: pct > 66 ? brightColor : dimColor,
      }} />
    );
  };

  return (
    <View style={{ width: 240, height: 130, alignItems: 'center', justifyContent: 'flex-end' }}>
      {renderArc(240, 120, 'rgba(59,76,202,0.2)', 'rgba(59,76,202,0.85)', outerPct)}
      {renderArc(192, 96, 'rgba(250,204,21,0.2)', 'rgba(250,204,21,0.85)', middlePct)}
      {renderArc(144, 72, 'rgba(239,68,68,0.2)', 'rgba(239,68,68,0.85)', innerPct)}
    </View>
  );
}

// ========== QUESTION BANK (250+ NY Notary Questions) ==========
const QUESTIONS = [
  // Topic 1: Appointments & Qualifications
  { id: 1, q: "What is the term length for a New York notary public?", o: ["2 years", "4 years", "5 years", "10 years"], a: 1 },
  { id: 2, q: "What is the minimum age to become a New York notary public?", o: ["16", "17", "18", "21"], a: 2 },
  { id: 3, q: "Which of the following is required to become a NY notary?", o: ["Law degree", "Pass a written exam", "U.S. citizenship", "College diploma"], a: 1 },
  { id: 4, q: "A NY notary may perform notarial acts anywhere in:", o: ["Their county only", "Their city only", "The entire state of New York", "Neighboring states"], a: 2 },
  { id: 16, q: "A notary commission is issued by:", o: ["Mayor", "Governor", "Secretary of State", "Judge"], a: 2 },
  { id: 21, q: "A notary is a:", o: ["Lawyer", "Public officer", "Judge", "Clerk only"], a: 1 },
  { id: 49, q: "A notary public is commissioned by:", o: ["Police", "Secretary of State", "Mayor", "Court clerk"], a: 1 },
  { id: 201, q: "The jurisdiction of a notary public appointed in the State of New York is:", o: ["Limited to the county in which they reside", "Limited to the county where they have a place of business", "Co-extensive with the boundaries of the State", "Limited to the judicial district of appointment"], a: 2 },
  { id: 202, q: "Which of the following is a requirement for a person to be appointed as a notary public in New York?", o: ["Must be at least 21 years of age", "Must be a citizen of the United States or a permanent resident", "Must have a high school diploma", "Must be an attorney-at-law"], a: 1 },
  { id: 203, q: "What is the term of office for a notary public in New York?", o: ["2 years", "4 years", "5 years", "10 years"], a: 1 },
  { id: 230, q: "The oath of office of a notary public must be filed with:", o: ["The Secretary of State only", "The County Clerk of the county of residence or business", "The City Hall", "The local courthouse"], a: 1 },
  { id: 251, q: "For a first-time applicant to get a commission they:", o: ["Must pass an exam", "Be fingerprinted", "Be at least 18 years of age", "All of the above"], a: 3 },
  { id: 252, q: "A certificate of authorization may be gotten:", o: ["From the governor's office", "From the Department of Real Estate", "From the Secretary of State", "None of the above"], a: 2 },
  { id: 278, q: "The true statement below about qualifications is, you must be:", o: ["Able to read Spanish", "A U.S. Citizen", "18 years of age", "Resident of New York"], a: 3 },
  
  { id: 42, q: "Notary jurisdiction is:", o: ["City", "County", "Statewide", "Nationwide"], a: 2 },
  { id: 114, q: "A notary can notarize documents to be filed in another State but:", o: ["Must use New York form", "Can't certify signer holds a particular capacity", "Can't charge any fees", "Only jurats"], a: 1 },
  { id: 164, q: "Notary jurisdiction in NY is:", o: ["County only", "City only", "Statewide", "Nationwide"], a: 2 },
  { id: 208, q: "A notary public who moves out of New York State but maintains a place of business in the state:", o: ["Forfeits their commission immediately", "May continue to serve as a notary public", "Must apply for a new commission in their new state", "Must notify the Secretary of State within 3 months to keep the commission"], a: 1 },
  { id: 232, q: "A notary's commission is issued by:", o: ["The County Clerk", "The Secretary of State", "The Department of Finance", "The Local Police Department"], a: 1 },
  { id: 254, q: "When a Notary changes a business address to a new county within New York:", o: ["The Notary must notify the Secretary of State of the address change", "The Notary must file a new oath of office and amendment to the Notary's bond in the new county before notarizing documents in the new county", "The Notary must change the name of the county in the Notary's seal", "All of the above"], a: 0 },
  { id: 280, q: "The power of a notary to act in a county other than where they qualified is granted by:", o: ["The New York Executive Law", "The Mayor of the city where they act", "A special permit from the County Clerk", "The United States Constitution"], a: 0 },
  
  // Topic 2: Notarial Fees & Rules  
  { id: 5, q: "What is the fee for an acknowledgment in NY?", o: ["$2", "$5", "$10", "$15"], a: 0 },
  { id: 6, q: "What is the fee for administering an oath in NY?", o: ["$2", "$5", "$10", "$0"], a: 0 },
  { id: 32, q: "A notary may charge:", o: ["Any fee", "No fee", "Up to legal limit", "Only tips"], a: 2 },
  { id: 58, q: "Notary fees are:", o: ["Unlimited", "Set by law", "Negotiated freely", "Optional"], a: 1 },
  { id: 72, q: "A notary can charge travel fees:", o: ["Never", "Freely", "If agreed upon", "Illegal"], a: 2 },
  { id: 122, q: "A notary may charge:", o: ["Any fee", "No fee", "Legal limit", "Only tips"], a: 2 },
  { id: 172, q: "A notary may charge:", o: ["Any fee", "No fee", "Legal limit", "Tips only"], a: 2 },
  { id: 204, q: "The fee for a notary public to take an acknowledgment or proof of execution by one person is:", o: ["$1.00", "$2.00", "$5.00", "$10.00"], a: 1 },
  { id: 207, q: "What is the fee for an oath or affirmation?", o: ["$0.75", "$1.50", "$2.00", "$3.00"], a: 2 },
  { id: 212, q: "The maximum fee for a protest of a bill or note is:", o: ["$0.75 for the protest and $0.10 for each notice (up to 5)", "$2.00 flat fee", "$5.00 for the protest and $1.00 for notices", "$1.50 for the protest and $0.50 for notices"], a: 0 },
  { id: 229, q: "The fee for changing a notary's name or address on the state's records is:", o: ["$5", "$10", "$20", "$25"], a: 1 },
  { id: 239, q: "The fee for taking a deposition is $2.00, plus:", o: ["$0.25 for each 100 words", "$1.00 for each page", "$0.50 for each witness", "$10.00 flat fee for the first hour"], a: 0 },
  { id: 241, q: "What is the fee for a County Clerk to issue a Certificate of Official Character?", o: ["$1.00", "$3.00", "$5.00", "$10.00"], a: 3 },
  { id: 256, q: "A notary may not charge a fee for:", o: ["Notarizing a document for a veteran", "Administering an oath to a public officer", "Notarizing a signature on a mortgage", "Taking an acknowledgment for a non-resident"], a: 1 },
  
  { id: 7, q: "Which is NOT a duty of a notary?", o: ["Administer oaths", "Certify copies", "Take acknowledgments", "Give legal advice"], a: 3 },
  { id: 22, q: "A notary can practice law?", o: ["Yes", "No", "Only sometimes", "Only in court"], a: 1 },
  { id: 40, q: "A notary can certify copies?", o: ["Yes", "No (generally)", "Always", "Only lawyers"], a: 1 },
  { id: 71, q: "Notary must not:", o: ["Verify ID", "Provide legal advice", "Witness signatures", "Administer oath"], a: 1 },
  { id: 95, q: "Notary cannot certify:", o: ["Identity", "Copies (generally)", "Oaths", "Signatures"], a: 1 },
  { id: 139, q: "Notary must not:", o: ["Verify ID", "Provide legal advice", "Witness signatures", "Administer oath"], a: 1 },
  { id: 189, q: "Notary must not:", o: ["Verify ID", "Give legal advice", "Witness signature", "Administer oath"], a: 1 },
  { id: 210, q: "The 'venue' on a notarial certificate refers to:", o: ["The location where the document was signed by the principal", "The county where the notary public's commission is on file", "The location where the notarial act is performed", "The permanent residence of the notary public"], a: 2 },
  { id: 222, q: "A notary public is prohibited from practicing law. This includes:", o: ["Giving advice on the legal effect of a document", "Taking an acknowledgment", "Administering an oath", "Witnessing a signature"], a: 0 },
  { id: 233, q: "Which of the following may not be appointed as a notary public?", o: ["A person convicted of a felony who has not been pardoned", "A person who is a member of the State Legislature", "A person who is not a resident of New York but has an office in the state", "A person who is a non-citizen but is a legal permanent resident"], a: 0 },
  { id: 257, q: "A non-attorney notary (qualified & bonded as an immigration consultant) may charge up to $10 for:", o: ["Completing a person's immigration application", "Oaths and affirmation", "Per signature on a Jurat", "All of the above"], a: 3 },
  { id: 281, q: "When a public agency pays an employee's expenses, the fees:", o: ["Shall be remitted to the agency", "Are distributed per an employee-agency agreement", "Are never collected", "Go to the notary"], a: 0 },
  { id: 282, q: "If a notary is unable to communicate with a customer the notary:", o: ["Should use an interpreter", "Refer them to someone who speaks their language", "Report them to Immigration authorities", "Should notarize any regular documents"], a: 1 },
  { id: 283, q: "In foreign language advertising regulations there are strict rules but the one exception is:", o: ["A business card in the foreign language", "A single desk plaque", "An 8 ½\" x 11\" brochure", "Yellow pages advertising"], a: 1 },
  
  // Topic 3: Identification & Presence
  { id: 8, q: "A notary must identify a signer by:", o: ["Guessing identity", "Personal knowledge or satisfactory evidence", "Phone confirmation", "Email verification"], a: 1 },
  { id: 18, q: "Which is acceptable ID?", o: ["Expired ID", "School ID without photo", "Government-issued photo ID", "Library card"], a: 2 },
  { id: 54, q: "What is \"satisfactory evidence\" of identity?", o: ["Personal guess", "Reliable identification", "Online search", "Verbal claim"], a: 1 },
  { id: 76, q: "A notary should check:", o: ["ID expiration", "Weather", "Bank account", "Phone number"], a: 0 },
  { id: 84, q: "Notary verifies identity through:", o: ["Guessing", "Reliable ID", "Email", "Text"], a: 1 },
  { id: 105, q: "Notary must identify signer using:", o: ["Guess", "Reliable evidence", "Social media", "Verbal claim"], a: 1 },
  { id: 129, q: "Notary must ensure ID is:", o: ["Expired", "Valid", "Fake", "Optional"], a: 1 },
  { id: 143, q: "Notary verifies identity via:", o: ["Guess", "Reliable ID", "Email", "Phone"], a: 1 },
  { id: 155, q: "Notary must identify signer using:", o: ["Guess", "Reliable evidence", "Social media", "Verbal claim"], a: 1 },
  { id: 179, q: "Notary must ensure ID is:", o: ["Expired", "Valid", "Fake", "Optional"], a: 1 },
  { id: 180, q: "What does not need to be on a passport?", o: ["Picture of holder", "Holder's signature", "Notary's signature", "Date of issue"], a: 2 },
  { id: 182, q: "An ID needs the holder's:", o: ["Picture", "Signature", "Physical Description", "All of the above"], a: 3 },
  { id: 193, q: "Notary verifies identity via:", o: ["Guess", "Reliable ID", "Email", "Phone"], a: 1 },
  { id: 216, q: "Which of the following is considered \"satisfactory evidence\" of identity?", o: ["A business card", "A current passport or driver's license", "A library card", "A social security card without a photo"], a: 1 },
  { id: 237, q: "To establish proper ID the Notary must accept which of the following from the principal:", o: ["Two credible witnesses with ID's who personally know the principal", "Credible witness personally known by Notary and principal with proper ID", "One proper ID – current or issued in the last five years", "All of the above"], a: 3 },
  { id: 271, q: "To be acceptable, ID's must be current or issued within the past:", o: ["1 year", "2 years", "5 years", "10 years"], a: 2 },
  { id: 273, q: "A foreign passport must have one additional item:", o: ["Stamp from U.S. Immigration Agency", "Address of signer", "Phone number of Issuing County", "Thumbprint"], a: 0 },
  
  { id: 29, q: "A notary must require:", o: ["Presence of signer", "Email", "Phone call", "Witness only"], a: 0 },
  { id: 48, q: "Notary must require signer presence?", o: ["Yes", "No", "Sometimes", "Optional"], a: 0 },
  { id: 68, q: "A notary must require personal appearance:", o: ["Always", "Never", "Sometimes", "Optional"], a: 0 },
  { id: 79, q: "Notary cannot notarize if signer is:", o: ["Present", "Identified", "Absent", "Willing"], a: 2 },
  { id: 94, q: "Notary acts require:", o: ["Absence", "Presence", "Phone", "Email"], a: 1 },
  { id: 104, q: "A notary must require:", o: ["Phone confirmation", "Personal appearance", "Email verification", "Witness only"], a: 1 },
  { id: 119, q: "Notary cannot notarize if signer is:", o: ["Present", "Identified", "Absent", "Willing"], a: 2 },
  { id: 120, q: "Notary acts require:", o: ["Absence", "Presence", "Phone", "Email"], a: 1 },
  { id: 126, q: "A notary must require:", o: ["Email", "Phone", "Personal appearance", "Witness only"], a: 2 },
  { id: 138, q: "Notary must require signer:", o: ["Absent", "Present", "Phone", "Email"], a: 1 },
  { id: 148, q: "Notary must require:", o: ["Email", "Phone", "Personal appearance", "Witness"], a: 2 },
  { id: 176, q: "A notary must require:", o: ["Email", "Phone", "Personal appearance", "Witness only"], a: 2 },
  { id: 235, q: "If a notary public is asked to notarize a document for a person who cannot sign their name, the person may:", o: ["Use a thumbprint as a signature", "Make a mark (like an \"X\") in the presence of the notary", "Have someone else sign for them without any witness", "Not have the document notarized"], a: 1 },
  { id: 246, q: "If a notary public is asked to notarize a document for a person who cannot sign their name due to physical incapacity, the notary should:", o: ["Sign the person's name for them without any witnesses", "Have the person make a \"mark\" (such as an \"X\") in the presence of the notary and a witness", "Refuse to notarize the document", "Use a thumbprint instead of a signature"], a: 1 },
  { id: 248, q: "When performing a signature by mark notarization:", o: ["The signer must make his or her mark in the Notary's journal", "The signer does not have to be identified", "The notary must make the mark in his or her journal", "The notary must sign the person's name near his or her mark on the signature line"], a: 0 },
  { id: 260, q: "If a person has no right thumb and a thumbprint is needed:", o: ["Use any finger", "Make a note of this problem", "You use the left thumb", "All of the above"], a: 3 },
  { id: 272, q: "Exceptions to personal appearance by the principal are:", o: ["There are none", "Credible witness", "Photo Business Card", "Subscribing Witness"], a: 3 },
  
  { id: 53, q: "Satisfactory evidence of identity means relying on either:", o: ["ID cards", "Credible identifying witnesses", "Business card photos", "a and b"], a: 3 },
  { id: 63, q: "When a subscribing witness brings a document the action is called:", o: ["Acknowledgment", "Protest", "Jurat", "Proof of Execution"], a: 3 },
  { id: 64, q: "If a principal cannot appear, the document may be brought to the notary by:", o: ["Any peace officer", "An agent for the principal", "A spouse", "One subscribing witness"], a: 3 },
  { id: 65, q: "A subscribing witness is placed under oath and asked:", o: ["Did you sign as a witness?", "Did the signer acknowledge their signing?", "Did the signer ask you to get the document notarized?", "All of the above"], a: 3 },
  { id: 85, q: "The main purpose of a credible identifying witness is to:", o: ["Substitute for a signer", "Watch the signer sign the document", "Prove that a person signed a document", "Identify a signer"], a: 3 },
  { id: 86, q: "Why are two witnesses for a signature by mark necessary?", o: ["To view the making or the acknowledging of the mark", "To identify the signer", "To sign the journal", "To sign for a disabled signer"], a: 0 },
  { id: 114, q: "If a credible witness personally knows the signer and the notary:", o: ["Only one witness is needed", "Two witnesses are needed", "Three witnesses are needed", "None of the above"], a: 0 },
  { id: 125, q: "To establish proper ID the Notary must accept which of the following from the principal:", o: ["Two credible witnesses with ID's who personally know the principal", "Credible witness personally known by Notary and principal with proper ID", "One proper ID – current or issued in the last five years", "All of the above"], a: 3 },
  { id: 131, q: "A subscribing witness can be identified by:", o: ["Their current U.S. Passport", "One credible witness known to the subscribing witness and the notary who has ID", "Two credible witnesses with proper ID cards", "A principal who knows them personally"], a: 1 },
  { id: 199, q: "Satisfactory evidence of identity means relying on either:", o: ["ID cards", "Credible identifying witnesses", "Business card photos", "a and b"], a: 3 },
  { id: 209, q: "When a subscribing witness brings a document the action is called:", o: ["Acknowledgment", "Protest", "Jurat", "Proof of Execution"], a: 3 },
  { id: 210, q: "If a principal cannot appear, the document may be brought to the notary by:", o: ["Any peace officer", "An agent for the principal", "A spouse", "One subscribing witness"], a: 3 },
  { id: 211, q: "A subscribing witness is placed under oath and asked:", o: ["Did you sign as a witness?", "Did the signer acknowledge their signing?", "Did the signer ask you to get the document notarized?", "All of the above"], a: 3 },
  { id: 214, q: "Credible witnesses:", o: ["Are never placed under oath", "Must not have a financial interest in the document", "Must always know the notary", "All of the above"], a: 1 },
  { id: 231, q: "The main purpose of a credible identifying witness is to:", o: ["Substitute for a signer", "Watch the signer sign the document", "Prove that a person signed a document", "Identify a signer"], a: 3 },
  { id: 261, q: "If a credible witness personally knows the signer and the notary:", o: ["Only one witness is needed", "Two witnesses are needed", "Three witnesses are needed", "None of the above"], a: 0 },
  
  // Topic 4: Acknowledgments & Jurats
  { id: 10, q: "What is an acknowledgment?", o: ["Sworn statement", "Verification of signature", "Legal advice", "Copy certification"], a: 1 },
  { id: 38, q: "Acknowledgment requires:", o: ["Oath", "Admission of signature", "Witness", "Copy"], a: 1 },
  { id: 60, q: "An acknowledgment certifies that under penalty of perjury:", o: ["Signer's identity was satisfactorily proven to notary", "The signer admits that they signed the document", "The signer appeared before the notary", "All of the above"], a: 3 },
  { id: 74, q: "A notary certificate proves:", o: ["Truth of document", "Identity and act", "Legal advice", "Ownership"], a: 1 },
  { id: 80, q: "The most frequently completed form is:", o: ["The acknowledgment", "Jurat", "Confidential marriage license", "Protest"], a: 0 },
  { id: 96, q: "A certificate reads: Subscribed & Sworn to before me on August 5, 2007 by ________. Whose name goes on the blank?", o: ["Notary", "Signer", "Credible Witness", "Secretary of State"], a: 1 },
  { id: 120, q: "The main purpose of an acknowledgment is to:", o: ["Authenticate signatures", "Establish mental competence", "Require personal appearance", "Both a and c"], a: 3 },
  { id: 121, q: "When notarizing a document containing an acknowledgment, the Notary:", o: ["Must see the document signer sign before them", "May accept a document that has already been signed", "Must administer an oath", "Must take a copy of the acknowledgment"], a: 1 },
  { id: 124, q: "One main purpose of a Jurat is to:", o: ["Not identify the signer", "Copy certify a form", "Make sure the signer signs in front of the Notary", "Gain evidence to insure truthfulness"], a: 2 },
  { id: 127, q: "A notary certificate proves:", o: ["Legal advice", "Identity and act", "Ownership", "Truth of content"], a: 1 },
  { id: 150, q: "Notary verifies:", o: ["Truth", "Identity", "Advice", "Ownership"], a: 1 },
  { id: 177, q: "Notary certificate proves:", o: ["Legal advice", "Identity and act", "Ownership", "Truth of content"], a: 1 },
  { id: 200, q: "Notary verifies:", o: ["Truth", "Identity", "Advice", "Ownership"], a: 1 },
  { id: 213, q: "A 'Jurat' is the part of an affidavit where:", o: ["The notary certifies the identity of the signer", "The notary certifies that the document was sworn to before them", "The signer acknowledges their signature", "The notary lists their commission expiration date"], a: 1 },
  { id: 227, q: "When a notary public takes an acknowledgment, they are certifying that:", o: ["The signer appeared before them and admitted to signing the document", "The content of the document is true", "The signer is of sound mind", "The document is legally binding"], a: 0 },
  { id: 228, q: "What is the fee for changing a notary's name or address on the state's records is:", o: ["$5", "$10", "$20", "$25"], a: 1 },
  { id: 238, q: "When taking an acknowledgment, the notary public must certify that the signer:", o: ["Is telling the truth", "Personally appeared before the notary and was known or identified to be the individual described", "Has a valid bank account", "Is a resident of the county of venue"], a: 1 },
  { id: 266, q: "An 'Acknowledgment' differs from an 'Affidavit' in that an acknowledgment:", o: ["Requires the signer to be under oath", "Does not require the signer to swear to the truth of the document's contents", "Is only used for court documents", "Cannot be performed by a notary who is also an attorney"], a: 1 },
  { id: 267, q: "When notarizing a document containing an acknowledgment, the Notary:", o: ["Must see the document signer sign before them", "May accept a document that has already been signed", "Must administer an oath", "Must take a copy of the acknowledgment"], a: 1 },
  { id: 269, q: "When is an oath involved with an acknowledgment:", o: ["Every time", "When the signer would like to swear that the contents of the document are true", "When the signer utilizes a credible witness as ID", "An oath is never used in an acknowledgment"], a: 2 },
  { id: 276, q: "The key wording of an acknowledgement is:", o: ["Subscribed and sworn to", "I swear the document is true", "Personally appeared", "Protest the payment"], a: 2 },
  
  { id: 11, q: "What is a jurat?", o: ["Signature verification only", "Oath + signature", "Copy certification", "ID check only"], a: 1 },
  { id: 20, q: "What is required for an oath?", o: ["Silence", "Verbal affirmation", "Signature only", "ID only"], a: 1 },
  { id: 36, q: "An oath to a witness:", o: ["Always refers to God", "Can use phrase 'under penalty of perjury'", "Never refers to a Superior Being", "Has only one recommended question"], a: 1 },
  { id: 48, q: "An affirmation is:", o: ["Jurat", "Legal equivalent of an oath but has no referral to a Supreme Being", "Never used", "All of the above"], a: 1 },
  { id: 55, q: "An oath is:", o: ["An affirmation", "Never used", "A solemn spoken pledge", "a and c"], a: 3 },
  { id: 59, q: "Which of the following is signed in the presence of the notary:", o: ["Acknowledgment", "Jurat", "Certificate", "None of the above"], a: 1 },
  { id: 88, q: "Notary may administer:", o: ["Contracts", "Oaths", "Laws", "Advice"], a: 1 },
  { id: 107, q: "An oath to a witness:", o: ["Always refers to God", "Can use phrase 'under penalty of perjury'", "Never refers to a Superior Being", "Has only one recommended question"], a: 1 },
  { id: 140, q: "Notary may administer:", o: ["Contracts", "Oaths", "Laws", "Advice"], a: 1 },
  { id: 183, q: "When taking an oath:", o: ["Signer must raise right hand", "Signer must pay extra fee", "Signer must repeat oath", "Raising right hand is not required"], a: 3 },
  { id: 190, q: "Notary may administer:", o: ["Contracts", "Oaths", "Laws", "Advice"], a: 1 },
  { id: 194, q: "An affirmation is:", o: ["Jurat", "Legal equivalent of an oath but has no referral to a Supreme Being", "Never used", "All of the above"], a: 1 },
  { id: 213, q: "A 'Jurat' is the part of an affidavit where:", o: ["The notary certifies the identity of the signer", "The notary certifies that the document was sworn to before them", "The signer acknowledges their signature", "The notary lists their commission expiration date"], a: 1 },
  { id: 217, q: "An 'Affidavit' is:", o: ["An oral statement made under oath", "A signed written statement made under oath", "A formal declaration of a signature", "A certificate of proof"], a: 1 },
  { id: 218, q: "The signature of the notary public and the venue must be:", o: ["Typed", "Pre-printed", "Handwritten", "Embossed"], a: 2 },
  { id: 226, q: "A notary public who is not an attorney and provides legal advice is guilty of:", o: ["A Class E felony", "A misdemeanor", "A civil violation only", "Contempt of court"], a: 1 },
  { id: 247, q: "A 'Jurat' is that part of an affidavit where the notary certifies that:", o: ["The signer acknowledged their signature freely", "The document was sworn to or affirmed before them on a specific date", "The signer is of sound mind and memory", "The document is a true and accurate copy"], a: 1 },
  { id: 253, q: "An oath is:", o: ["An affirmation", "Never used", "A solemn spoken pledge", "a and c"], a: 3 },
  { id: 270, q: "One main purpose of a Jurat is to:", o: ["Not identify the signer", "Copy certify a form", "Make sure the signer signs in front of the Notary", "Gain evidence to insure truthfulness"], a: 2 },
  
  { id: 24, q: "A notary can certify a copy of a power of attorney according to the:", o: ["Civil Code", "Probate Code", "Bus. & Prof. Code", "Notary Public Code"], a: 1 },
  { id: 56, q: "A certified copy certifies that the reproduction:", o: ["Is accurate", "Is never done", "Can be charged $30", "None of the above"], a: 0 },
  { id: 92, q: "Notaries may not certify a copy of a:", o: ["Journal entry requested by the Secretary of State", "Durable power of attorney for health care document", "Journal entry requested by a member of the public", "Limited power of attorney document"], a: 2 },
  { id: 106, q: "A notary can notarize documents to be filed in another State but:", o: ["Must use New York form", "Can't certify signer holds a particular capacity", "Can't charge any fees", "Only jurats"], a: 1 },
  { id: 111, q: "When performing a signature by mark notarization:", o: ["The signer must make his or her mark in the Notary's journal", "The signer does not have to be identified", "The notary must make the mark in his or her journal", "The notary must sign the person's name near his or her mark on the signature line"], a: 0 },
  { id: 234, q: "A 'Deposition' is:", o: ["A type of acknowledgment", "The testimony of a witness taken out of court under oath", "A formal protest of a check", "A signed affidavit"], a: 1 },
  { id: 236, q: "The fee for taking a deposition is $2.00, plus an additional amount for each 100 words. That amount is:", o: ["$0.10", "$0.25", "$0.50", "$1.00"], a: 1 },
  { id: 238, q: "What is the maximum civil penalty for a notary public who fails to perform their duties faithfully?", o: ["They are liable to the party injured for all damages sustained", "A fixed fine of $500", "Only the loss of their commission", "They cannot be sued if the notarization was done for free"], a: 0 },
  { id: 240, q: "A notary public's seal is:", o: ["Required for every notarial act in New York", "Not required, but the notary must include their name, venue, and commission details in black ink", "Only required for real estate documents", "Only required for documents going out of the state"], a: 1 },
  { id: 242, q: "Which of the following describes \"Satisfactory Evidence\" of identity under New York law?", o: ["A business card with the signer's name", "The oath of a credible witness who is known to the notary", "A credit card with a signature on the back", "A social security card"], a: 1 },
  { id: 258, q: "A Notary Public can notarize a signature on a document that:", o: ["They signed as a principal", "In which they have a direct financial interest", "Is incomplete", "Is in a foreign language"], a: 3 },
  { id: 274, q: "A notary may notarize a document written in a foreign language if:", o: ["They understand it fully", "They don't understand it", "The notarial certificate is proper", "It's translated"], a: 2 },
  { id: 275, q: "Which of the following is NOT a power of a notary public?", o: ["To demand acceptance or payment of foreign and inland bills of exchange", "To take acknowledgments of deeds", "To issue marriage licenses", "To administer oaths and affirmations"], a: 2 },
  
  // Topic 5: Misconduct & Penalties
  { id: 17, q: "Notary misconduct may result in:", o: ["Promotion", "Commission revocation", "Bonus", "Tax refund"], a: 1 },
  { id: 31, q: "Notary misconduct includes:", o: ["Verifying ID", "Backdating", "Administering oath", "Charging fee"], a: 1 },
  { id: 37, q: "Notary must avoid:", o: ["Fraud", "ID checks", "Oaths", "Signatures"], a: 0 },
  { id: 41, q: "Notary must not:", o: ["Verify ID", "Commit fraud", "Sign certificate", "Charge fee"], a: 1 },
  { id: 57, q: "Influencing a notary to perform improperly is a:", o: ["Moral Turpitude Felony", "Misdemeanor", "Felony", "Infraction"], a: 1 },
  { id: 60, q: "A notary should never:", o: ["Check ID", "Backdate a certificate", "Sign documents", "Charge a fee"], a: 1 },
  { id: 67, q: "Notary misconduct includes:", o: ["Checking ID", "Charging legal fee", "False notarization", "Administering oath"], a: 2 },
  { id: 82, q: "A notary cannot:", o: ["Identify signer", "Commit fraud", "Witness signature", "Administer oath"], a: 1 },
  { id: 87, q: "A notary must not:", o: ["Witness signature", "Falsify records", "Charge fee", "Check ID"], a: 1 },
  { id: 103, q: "Notary misconduct includes:", o: ["Proper ID check", "Backdating", "Administering oath", "Charging fee"], a: 1 },
  { id: 153, q: "Notary misconduct includes:", o: ["ID verification", "Backdating", "Administering oath", "Charging fee"], a: 1 },
  { id: 216, q: "A notary public who executes a certificate known to be false is guilty of:", o: ["A Class A misdemeanor", "A Class D felony", "A Class E felony", "A petty offense"], a: 0 },
  { id: 218, q: "If a notary public's commission expires, they:", o: ["May continue to notarize for a 30-day grace period", "Must stop performing all notarial acts immediately", "May only notarize for family members", "Can renew by paying a late fee without re-testing"], a: 1 },
  { id: 231, q: "A notary who is guilty of \"Forgery in the Second Degree\" has committed a:", o: ["Class A Misdemeanor", "Class D Felony", "Class E Felony", "Petty Offense"], a: 1 },
  { id: 240, q: "The word \"Affiant\" refers to:", o: ["The notary public", "The person who makes and subscribes an affidavit", "The lawyer who drafted the document", "The witness to a signature"], a: 1 },
  { id: 263, q: "A notary public who executes a certificate they know to be false is guilty of a:", o: ["Class A Misdemeanor", "Class E Felony", "Civil violation only", "Class C Felony"], a: 0 },
  { id: 264, q: "Any person who coerces a notary to perform improperly is guilty of:", o: ["A Felony", "An Infraction", "Nothing", "Misdemeanor"], a: 3 },
  { id: 265, q: "A person who is not commissioned and holds herself out as a notary is:", o: ["Guilty of a felony", "Legal", "Guilty of an infraction", "Guilty of a misdemeanor"], a: 3 },
  
  { id: 44, q: "A notary is liable for:", o: ["Nothing", "Negligence", "Weather", "Fees"], a: 1 },
  { id: 50, q: "Notary's role is to prevent:", o: ["Taxes", "Fraud", "Travel", "Fees"], a: 1 },
  { id: 125, q: "A notary cannot:", o: ["Identify signer", "Falsify notarization", "Witness signature", "Administer oath"], a: 1 },
  { id: 134, q: "A notary cannot:", o: ["Check ID", "Commit fraud", "Witness signatures", "Administer oath"], a: 1 },
  { id: 147, q: "Notary duty is to:", o: ["Advise", "Prevent fraud", "Draft", "Represent"], a: 1 },
  { id: 171, q: "Notary protects against:", o: ["Fees", "Fraud", "Delays", "Errors"], a: 1 },
  { id: 206, q: "A notary public who is guilty of \"misconduct\" in the performance of their duties:", o: ["Is liable to the party injured for all damages sustained", "Only loses their commission", "Must pay a $10 fine", "Cannot be sued in civil court"], a: 0 },
  { id: 214, q: "A notary public's seal is:", o: ["Mandatory for all documents in New York", "Not mandatory, but the notary must include specific information in black ink", "Only required for documents going out of state", "Only required for real estate transactions"], a: 1 },
  { id: 220, q: "The notary or security bond protects the:", o: ["Notary", "Public", "Employer", "State"], a: 1 },
  { id: 244, q: "A notary public can be liable for damages if they:", o: ["Refuse to notarize a document for a person who lacks ID", "Perform a notarial act in a negligent or fraudulent manner", "Charge less than the $2.00 fee", "Use a purple ink stamp instead of black"], a: 1 },
  { id: 245, q: "When a notary public takes a 'proof of execution,' they are:", o: ["Witnessing the principal sign the document", "Taking the testimony of a subscribing witness who saw the principal sign", "Checking the document for spelling errors", "Verifying that the document is a true copy"], a: 1 },
  { id: 255, q: "A notary public who uses their power to defraud another person is liable for:", o: ["Only the fee they charged", "Treble (triple) damages in a civil action", "A $10 fine", "Nothing if they weren't caught by the police"], a: 1 },
  { id: 259, q: "A judgment is lodged against a Notary for $22,000 and the bonding company pays $15,000 to the client. The notary is liable for:", o: ["$7,000", "$22,000", "$15,000", "$0"], a: 1 },
  { id: 275, q: "What is the maximum term of imprisonment for a Class A misdemeanor, such as official misconduct by a notary?", o: ["6 months", "1 year", "2 years", "5 years"], a: 1 },
  
  { id: 23, q: "What happens if commission expires?", o: ["Still valid", "Cannot notarize", "Auto-renewed", "Transfers"], a: 1 },
  { id: 34, q: "A notary's authority ends when:", o: ["Fee collected", "Commission expires", "Document signed", "ID checked"], a: 1 },
  { id: 99, q: "By using the term notario publico in an advertisement, the Notary's commission could be:", o: ["Suspended for a period of not less than six months or revoked immediately", "Suspended for a period of not less than six months and revoked on the second offense", "Suspended for a period of not less than one year and revoked on the second offense", "None of the above"], a: 2 },
  { id: 102, q: "A Notary who engages in the unauthorized practice of law may face:", o: ["Commission denial", "Commission revocation", "Commission suspension", "All of the above"], a: 3 },
  { id: 115, q: "When the last day for filing an instrument or other document with a state agency falls upon a Saturday or holiday, such act may be performed:", o: ["Within one week", "Within two weeks", "Within thirty days", "Upon the next business day"], a: 3 },
  { id: 137, q: "When a check has not been honored for payment, the Secretary of State shall give a written notice. If no correction is done a second notice of cancellation shall be effective when:", o: ["90 days", "30 days", "20 days", "10 days"], a: 2 },
  { id: 226, q: "Which official has the power to remove a notary public from office?", o: ["The Governor", "The County Clerk", "The Secretary of State", "The Attorney General"], a: 2 },
  { id: 249, q: "A Notary may use his or her commission:", o: ["To endorse a product", "To notarize for veterans", "To advise clients on immigration matters", "Both a and c"], a: 1 },
  { id: 250, q: "When can your notary commission be suspended and/or revoked?", o: ["Not paying child support", "Charging $10 for a set of immigration papers in addition to normal notarization fees", "Charging a friend less than the general public", "Entering the amount charged in your journal"], a: 0 },
  { id: 268, q: "A notary may be removed from office for:", o: ["Moving to a different county within New York", "Charging less than the statutory fee", "Making a false statement on their application", "Refusing to notarize a document for a person they don't know"], a: 2 },
  { id: 284, q: "A notary who does not deliver papers to a county clerk after they allow a commission to expire is:", o: ["Guilty of a felony", "Guilty of a misdemeanor", "Guilty of an infraction", "None of the above"], a: 1 },
  
  // Topic 6: Official Documents & Procedures  
  { id: 13, q: "A NY notary seal is:", o: ["Required", "Optional", "Illegal", "Only for attorneys"], a: 1 },
  { id: 27, q: "Notary stamp must include:", o: ["Address", "Commission info", "Phone number", "Social security"], a: 1 },
  { id: 61, q: "Notary certificates must include:", o: ["Signature and date", "Only stamp", "Address only", "Phone number"], a: 0 },
  { id: 66, q: "An embossed seal impression:", o: ["Is always required by Notary Law", "Can never be used", "Is acceptable but not required", "Is only for senior notaries"], a: 2 },
  { id: 73, q: "A notary seal should be:", o: ["Illegible", "Clear", "Optional always", "Large only"], a: 1 },
  { id: 75, q: "The only documents that do not require a seal are:", o: ["Subdivision maps", "Veterans certificate", "Circulator's affidavit", "Change of venue"], a: 0 },
  { id: 79, q: "A Notary seal must:", o: ["Be photographically reproducible and contain an expiration date", "Contain the state seal and the words notary public", "Have a serrated or milled edge border", "All of the above"], a: 3 },
  { id: 83, q: "Some of the elements of a seal are:", o: ["State seal and notary's name", "Expiration date of commission and county where oath is on file", "Sequential ID number of manufacturer and notary's sequential commission number", "All of the above"], a: 3 },
  { id: 97, q: "A notary must sign using:", o: ["Alias", "Commission name", "Nickname", "Initials"], a: 1 },
  { id: 144, q: "A notary must sign using:", o: ["Alias", "Commission name", "Nickname", "Initials"], a: 1 },
  { id: 161, q: "Notaries obtain their seals from the:", o: ["Secretary of State", "County Clerk", "Approved vendors or manufacturers", "Their employer"], a: 2 },
  { id: 162, q: "Notaries obtain their seals from the:", o: ["Secretary of State", "County Clerk", "Approved vendors or manufacturers", "Their employer"], a: 2 },
  { id: 194, q: "A notary must sign using:", o: ["Alias", "Commission name", "Nickname", "Initials"], a: 1 },
  { id: 208, q: "Notaries obtain their seals from the:", o: ["Secretary of State", "County Clerk", "Approved vendors or manufacturers", "Their employer"], a: 2 },
  { id: 213, q: "A notary's seal is:", o: ["Required for all documents in New York", "Not required, but the notary must include specific information in black ink", "Only required for documents going out of state", "Only required for real estate transactions"], a: 1 },
  { id: 224, q: "A notary seal should be:", o: ["Illegible", "Clear", "Optional always", "Large only"], a: 1 },
  { id: 225, q: "A Notary seal must:", o: ["Be photographically reproducible and contain an expiration date", "Contain the state seal and the words notary public", "Have a serrated or milled edge border", "All of the above"], a: 3 },
  { id: 262, q: "Which of the following must be included in a Journal:", o: ["Date of document", "Address of signer", "Character of every document", "Thumbprint of a trustee deed's signer"], a: 2 },
  
  { id: 25, q: "You may turn your journal over to:", o: ["Your Employer", "No one", "A Peace Officer with probable cause", "An Auditor"], a: 2 },
  { id: 29, q: "If you give up your journal to a proper authority, you must notify the Secretary of State within:", o: ["1 day", "10 days", "30 days", "1 month"], a: 1 },
  { id: 38, q: "Notaries must:", o: ["Keep a photocopy of every document notarized", "Keep their stamp and journal under their direct control", "Refuse service to a homeless individual", "None of the above"], a: 1 },
  { id: 62, q: "Notaries obtain their seals from the:", o: ["Secretary of State", "County Clerk", "Approved vendors or manufacturers", "Their employer"], a: 2 },
  { id: 72, q: "An employer of a Notary can:", o: ["Copy Journal entries of business generated documents in front of the notary", "Inspect and retain a sequential journal at any time", "Enter necessary corrections to journal", "Appoint another employee to use the journal when the notary is absent"], a: 0 },
  { id: 77, q: "If a person has no right thumb and a thumbprint is needed:", o: ["Use any finger", "Make a note of this problem", "You use the left thumb", "All of the above"], a: 3 },
  { id: 82, q: "Which items must always be put in the journal:", o: ["Date, time, type of document, fees", "Date, type of document, fees, address of signer", "Fees, time, document date, name of signer", "Date, time, fees, thumbprint"], a: 0 },
  { id: 87, q: "You are notarizing a document for a personal friend. Which of the following must be included in your journal?", o: ["Signer's driver's license number", "Type of Document", "Notary fee", "All of the above"], a: 3 },
  { id: 88, q: "A written request for a photocopy of a journal entry must contain:", o: ["Type of notarization, type of document and names of parties", "Type of document, month and year of notarization, and parties' signatures", "Type of notarization, month and year of notarization and names of parties", "Type of document, month and year of notarization and names of parties"], a: 3 },
  { id: 89, q: "A right thumbprint is not required in the Notary journal for a:", o: ["Deed of reconveyance", "Grant deed", "Warranty deed", "Deed of trust"], a: 0 },
  { id: 108, q: "If your employer, John Smith, asks to see your journal, which you use in business, to see who is giving him the most business, you should:", o: ["Let him look at your journal", "Refuse to let him look at the journal", "Let him see only the items pertaining to his business", "Remind him it is your journal and he may not look at it"], a: 2 },
  { id: 113, q: "Which of the following must be included in a Journal:", o: ["Date of document", "Address of signer", "Character of every document", "Thumbprint of a trustee deed's signer"], a: 2 },
  { id: 116, q: "Notaries need not record in their journals:", o: ["The date and time of notarization", "The fees charged for notarial services", "Type of document notarized", "The signer's address"], a: 3 },
  { id: 185, q: "A notary must complete:", o: ["Nothing", "Certificate", "Contract", "ID"], a: 1 },
  { id: 186, q: "A notary verifies:", o: ["Content truth", "Identity", "Advice", "Ownership"], a: 1 },
  { id: 219, q: "A notary must respond to a request for a transaction within ____days.", o: ["One", "Two", "Thirty", "Fifteen"], a: 3 },
  { id: 221, q: "The only documents that do not require a seal are:", o: ["Subdivision maps", "Veterans certificate", "Circulator's affidavit", "Change of venue"], a: 0 },
  { id: 223, q: "The county named in the Venue is where:", o: ["The signer personally appeared", "The notary's business is located", "Where the signer lives", "None of the above"], a: 0 },
  { id: 255, q: "In the case of the death of a notary public, the personal representative of the deceased shall:", o: ["Promptly notify the Secretary of State and return journal to the Secretary of State", "Promptly notify the Secretary of State and return seal and journal to the State", "Promptly notify the County where the oath and bond are recorded", "Promptly notify the Secretary of State and send their papers and records to the county where their oath is recorded"], a: 3 },
  
  { id: 14, q: "A notary's signature must match:", o: ["Their nickname", "Commission name", "Any variation", "Client preference"], a: 1 },
  { id: 33, q: "A notary must complete certificate:", o: ["Before signing", "During notarization", "After leaving", "Optional"], a: 1 },
  { id: 35, q: "Notary certificates are signed by:", o: ["Notary", "Secretary of State", "Client", "Lender"], a: 0 },
  { id: 45, q: "Notary must sign using:", o: ["Nickname", "Commissioned name", "Initials", "Alias"], a: 1 },
  { id: 61, q: "Notary certificates must include:", o: ["Signature and date", "Only stamp", "Address only", "Phone number"], a: 0 },
  { id: 80, q: "A notary must sign:", o: ["Later", "Immediately", "Optional", "At home"], a: 1 },
  { id: 81, q: "Notary must date certificate:", o: ["Incorrectly", "Accurately", "Later", "Optional"], a: 1 },
  { id: 96, q: "A certificate reads: Subscribed & Sworn to before me on August 5, 2007 by ________. Whose name goes on the blank?", o: ["Notary", "Signer", "Credible Witness", "Secretary of State"], a: 1 },
  { id: 107, q: "Notary certificate must be:", o: ["Blank", "Accurate", "Optional", "Incomplete"], a: 1 },
  { id: 116, q: "A notary must sign:", o: ["Later", "At time of notarization", "At home", "Optional"], a: 1 },
  { id: 117, q: "Notary must date certificate:", o: ["Incorrectly", "Accurately", "Later", "Optional"], a: 1 },
  { id: 133, q: "It is never acceptable to affix a notary seal and signature to a document without:", o: ["The notarial wording", "Being paid", "Giving an oath", "Seeing the person sign the document"], a: 0 },
  { id: 145, q: "Notary must date:", o: ["Incorrectly", "Accurately", "Later", "Optional"], a: 1 },
  { id: 166, q: "Notary must sign:", o: ["Later", "At time of act", "At home", "Optional"], a: 1 },
  { id: 167, q: "Notary must date certificate:", o: ["Incorrectly", "Accurately", "Later", "Optional"], a: 1 },
  { id: 181, q: "Notary certificates are signed by:", o: ["Notary", "Secretary of State", "Client", "Lender"], a: 0 },
  { id: 195, q: "Notary must date:", o: ["Incorrectly", "Accurately", "Later", "Optional"], a: 1 },
  { id: 240, q: "A notary must include their \"Commission Expiration Date\" on:", o: ["Every notarial certificate", "Only on affidavits", "Only when using a seal", "Only for real estate documents"], a: 0 },
  { id: 263, q: "When the venue of the Notary's certificate has been filled in beforehand with an incorrect state and county, the Notary must:", o: ["Attach a loose certificate with a correct venue", "Reject the document", "Not tamper with words that may have been filled in by an attorney", "Line through the inapplicable words, writing in the correct state and county"], a: 3 },
  { id: 277, q: "A notary public must include their \"Commission Expiration Date\" on:", o: ["Every notarial certificate", "Only on affidavits", "Only when using a seal", "Only for real estate documents"], a: 0 },
  { id: 279, q: "It is never acceptable to affix a notary seal and signature to a document without:", o: ["The notarial wording", "Being paid", "Giving an oath", "Seeing the person sign the document"], a: 0 },
];

export default function App() {
  const [currentScreen, setCurrentScreen] = useState('study');
  const [masteryScore, setMasteryScore] = useState(0);
  const [dailyStreak, setDailyStreak] = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);
  const [totalTests, setTotalTests] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [answeredQuestions, setAnsweredQuestions] = useState(0);
  const [studiedDays, setStudiedDays] = useState([]);
  const [freeTestUsed, setFreeTestUsed] = useState(false);
  const [lastFreeTestResults, setLastFreeTestResults] = useState(null);
  const [todayQuestionTimestamp, setTodayQuestionTimestamp] = useState(null);
  const [missedIds, setMissedIds] = useState([]);
  const [quizQuestions, setQuizQuestions] = useState([]);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizResults, setQuizResults] = useState(null);
  const [isPro, setIsPro] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [topicProgress, setTopicProgress] = useState({});

  let [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });

  // Initialize RevenueCat and check entitlement
  useEffect(() => {
    const initRevenueCat = async () => {
      try {
        Purchases.setLogLevel(LOG_LEVEL.DEBUG);
        await Purchases.configure({ apiKey: REVENUECAT_API_KEY });
        console.log('[RevenueCat] Initialized successfully');
        
        // Add listener for customer info updates (fires on purchase)
        Purchases.addCustomerInfoUpdateListener((info) => {
          console.log('[RevenueCat] Customer info updated');
          console.log('[RevenueCat] Active entitlements:', Object.keys(info.entitlements.active));
          const isActive = info.entitlements.active[ENTITLEMENT_ID] !== undefined;
          console.log('[RevenueCat] isPro after update:', isActive);
          setIsPro(isActive);
        });
        
        await checkEntitlement();
      } catch (e) {
        console.log('[RevenueCat] Init error:', e);
      }
    };
    initRevenueCat();
    loadUserData();
  }, []);

  const checkEntitlement = async (showDebugAlert = false) => {
    try {
      const customerInfo = await Purchases.getCustomerInfo();
      const activeEntitlements = Object.keys(customerInfo.entitlements.active);
      console.log('[RevenueCat] All entitlements:', JSON.stringify(customerInfo.entitlements, null, 2));
      console.log('[RevenueCat] Active entitlements:', activeEntitlements);
      const isActive = customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined;
      setIsPro(isActive);
      console.log('[RevenueCat] Entitlement check - looking for:', ENTITLEMENT_ID);
      console.log('[RevenueCat] Entitlement check result:', isActive ? 'PRO' : 'FREE');
      
      if (showDebugAlert) {
        Alert.alert(
          'Entitlement Debug',
          `Looking for: "${ENTITLEMENT_ID}"\n\nActive entitlements: ${activeEntitlements.length > 0 ? activeEntitlements.join(', ') : 'NONE'}\n\nisPro: ${isActive}`
        );
      }
      
      return isActive;
    } catch (e) {
      console.log('[RevenueCat] Entitlement check error:', e);
      if (showDebugAlert) {
        Alert.alert('Error', `Entitlement check failed: ${e.message}`);
      }
      return false;
    }
  };

  const showPaywall = async () => {
    try {
      // Always show the paywall (not "IfNeeded") so user can purchase
      const paywallResult = await RevenueCatUI.presentPaywall();
      console.log('[RevenueCat] Paywall result:', paywallResult);
      
      // Check entitlement after paywall closes
      const nowPro = await checkEntitlement();
      console.log('[RevenueCat] After paywall close, isPro:', nowPro);
      if (nowPro) {
        Alert.alert('Welcome!', 'You now have full access to all questions and features!');
      }
    } catch (e) {
      console.log('[RevenueCat] Paywall error:', e);
    }
  };

  const loadUserData = async () => {
    try {
      const data = await AsyncStorage.getItem('@user_progress');
      if (data) {
        const p = JSON.parse(data);
        setMasteryScore(p.masteryScore || 0);
        setDailyStreak(p.dailyStreak || 0);
        setLongestStreak(p.longestStreak || 0);
        setTotalTests(p.totalTests || 0);
        setCorrectAnswers(p.correctAnswers || 0);
        setAnsweredQuestions(p.answeredQuestions || 0);
        setStudiedDays(p.studiedDays || []);
        setFreeTestUsed(p.freeTestUsed || false);
        if (p.lastFreeTestCorrect != null && p.lastFreeTestTotal != null) {
          setLastFreeTestResults({ correct: p.lastFreeTestCorrect, total: p.lastFreeTestTotal });
        }
        setTodayQuestionTimestamp(p.todayQuestionTimestamp || null);
        setMissedIds(p.missedIds || []);
        setTopicProgress(p.topicProgress || {});
      }
    } catch (e) { console.log('Load error:', e); }
  };

  const saveData = async (updates) => {
    try {
      const raw = await AsyncStorage.getItem('@user_progress');
      const current = raw ? JSON.parse(raw) : {};
      const merged = { ...current, ...updates };
      await AsyncStorage.setItem('@user_progress', JSON.stringify(merged));
    } catch (e) { console.log('Save error:', e); }
  };

  const markStudied = async () => {
    const today = getToday();
    const newDays = studiedDays.includes(today) ? studiedDays : [...studiedDays, today];
    const streak = calcStreak(newDays);
    const longest = Math.max(longestStreak, streak);
    setStudiedDays(newDays);
    setDailyStreak(streak);
    setLongestStreak(longest);
    await saveData({ studiedDays: newDays, dailyStreak: streak, longestStreak: longest });
  };

  const startTodayQuestion = async () => {
    // Check if 24 hours have passed since last answer
    if (todayQuestionTimestamp) {
      const timeSinceAnswer = Date.now() - todayQuestionTimestamp;
      const twentyFourHours = 24 * 60 * 60 * 1000;
      if (timeSinceAnswer < twentyFourHours) {
        const hoursLeft = Math.ceil((twentyFourHours - timeSinceAnswer) / (60 * 60 * 1000));
        Alert.alert('Come Back Later', `Your next free question unlocks in ${hoursLeft} hour${hoursLeft !== 1 ? 's' : ''}. Unlock premium for unlimited access!`, [
          { text: 'OK', style: 'cancel' },
          { text: 'Unlock All', onPress: showPaywall },
        ]);
        return;
      }
    }
    const dayOfYear = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
    const qIndex = dayOfYear % QUESTIONS.length;
    setQuizQuestions([QUESTIONS[qIndex]]);
    setQuizTitle("Today's");
    setCurrentScreen('quiz');
  };

  const startFreeTest = async () => {
    // If they already took the free test AND we have their results saved, show results
    if (freeTestUsed && lastFreeTestResults) {
      setQuizResults(lastFreeTestResults);
      setCurrentScreen('results');
      return;
    }
    // Otherwise let them take (or retake) the test - handles stale data migration
    const picked = shuffleArray(QUESTIONS).slice(0, 5);
    setQuizQuestions(picked);
    setQuizTitle('Free Test');
    setCurrentScreen('quiz');
  };

  const startQuickExam = () => {
    const picked = shuffleArray(QUESTIONS).slice(0, 10);
    setQuizQuestions(picked);
    setQuizTitle('Quick Exam');
    setCurrentScreen('quiz');
  };

  const startRandomSetExam = () => {
    // Random 45-question set (like the actual NY notary exam)
    const picked = shuffleArray(QUESTIONS).slice(0, 45);
    setQuizQuestions(picked);
    setQuizTitle('Random Set Exam');
    setCurrentScreen('quiz');
  };

  const startMissedQuestions = () => {
    if (missedIds.length === 0) {
      Alert.alert('No Missed Questions', 'You haven\'t missed any questions yet. Keep practicing!');
      return;
    }
    const missedQuestions = QUESTIONS.filter(q => missedIds.includes(q.id));
    setQuizQuestions(shuffleArray(missedQuestions));
    setQuizTitle('Missed Questions');
    setCurrentScreen('quiz');
  };

  const openTopicDetail = (topic) => {
    setSelectedTopic(topic);
    setCurrentScreen('topicDetail');
  };

  const startTopicExam = (topic) => {
    const questionIds = getTopicQuestionIds(topic);
    const topicQuestions = QUESTIONS.filter(q => questionIds.includes(q.id));
    setQuizQuestions(shuffleArray(topicQuestions));
    setQuizTitle(topic.title);
    setCurrentScreen('quiz');
  };

  const finishQuiz = async (correct, total, missed, answeredCorrectlyIds = []) => {
    await markStudied();
    const newCorrect = correctAnswers + correct;
    const newAnswered = answeredQuestions + total;
    const newTests = totalTests + (total > 1 ? 1 : 0);
    const newMastery = Math.round((newCorrect / QUESTIONS.length) * 100);
    // Add new misses, but remove questions that were answered correctly this time
    const afterRemovingCorrect = missedIds.filter(id => !answeredCorrectlyIds.includes(id));
    const newMissed = [...new Set([...afterRemovingCorrect, ...missed])];
    setCorrectAnswers(newCorrect);
    setAnsweredQuestions(newAnswered);
    setTotalTests(newTests);
    setMasteryScore(newMastery);
    setMissedIds(newMissed);
    const updates = { correctAnswers: newCorrect, answeredQuestions: newAnswered, totalTests: newTests, masteryScore: newMastery, missedIds: newMissed };
    
    // Track topic progress if this was a topic exam
    const matchedTopic = TOPICS.find(t => t.title === quizTitle);
    if (matchedTopic) {
      const newTopicProgress = {
        ...topicProgress,
        [matchedTopic.id]: {
          completed: true,
          correct: correct,
          total: total,
          percentage: Math.round((correct / total) * 100),
          missedIds: missed,
        }
      };
      setTopicProgress(newTopicProgress);
      updates.topicProgress = newTopicProgress;
    }
    
    if (quizTitle === "Today's") {
      const timestamp = Date.now();
      setTodayQuestionTimestamp(timestamp);
      updates.todayQuestionTimestamp = timestamp;
    }
    if (quizTitle === 'Free Test') {
      setFreeTestUsed(true);
      setLastFreeTestResults({ correct, total });
      updates.freeTestUsed = true;
      updates.lastFreeTestCorrect = correct;
      updates.lastFreeTestTotal = total;
    }
    await saveData(updates);
    if (quizTitle === 'Free Test') {
      setQuizResults({ correct, total });
      setCurrentScreen('results');
    } else {
      setCurrentScreen('study');
    }
  };

  const goHome = () => { setCurrentScreen('study'); setQuizResults(null); };

  if (!fontsLoaded) {
    return (<View style={styles.loadingContainer}><Text>Loading...</Text></View>);
  }

  const showTabs = currentScreen === 'study' || currentScreen === 'stats' || currentScreen === 'settings';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} translucent={false} />
      <View style={styles.container}>
        {currentScreen === 'study' && (
          <StudyScreen
            masteryScore={masteryScore}
            correctAnswers={correctAnswers}
            dailyStreak={dailyStreak}
            studiedDays={studiedDays}
            missedIds={missedIds}
            isPro={isPro}
            topicProgress={topicProgress}
            todayQuestionTimestamp={todayQuestionTimestamp}
            onTodayQuestion={startTodayQuestion}
            onFreeTest={startFreeTest}
            onQuickExam={() => startQuickExam()}
            onRandomSetExam={() => startRandomSetExam()}
            onMissedQuestions={() => startMissedQuestions()}
            onTopicSelect={openTopicDetail}
            onSettings={() => setCurrentScreen('settings')}
            onPaywall={showPaywall}
            onDebugEntitlement={() => checkEntitlement(true)}
          />
        )}
        {currentScreen === 'stats' && (
          <StatsScreen
            masteryScore={masteryScore}
            totalTests={totalTests}
            correctAnswers={correctAnswers}
            answeredQuestions={answeredQuestions}
            dailyStreak={dailyStreak}
            longestStreak={longestStreak}
            onPaywall={showPaywall}
          />
        )}
        {currentScreen === 'quiz' && (
          <QuizScreen
            questions={quizQuestions}
            title={quizTitle}
            onFinish={finishQuiz}
            onBack={goHome}
          />
        )}
        {currentScreen === 'results' && (
          <ResultsScreen results={quizResults} onHome={goHome} onPaywall={showPaywall} />
        )}
        {currentScreen === 'settings' && (
          <SettingsScreen onBack={() => setCurrentScreen('study')} onPaywall={showPaywall} />
        )}
        {currentScreen === 'topicDetail' && selectedTopic && (
          <TopicDetailScreen
            topic={selectedTopic}
            topicProgress={topicProgress}
            onBack={() => setCurrentScreen('study')}
            onStartExam={() => startTopicExam(selectedTopic)}
            onPaywall={showPaywall}
          />
        )}

        {showTabs && (
          <View style={styles.tabBar}>
            <TouchableOpacity style={styles.tab} onPress={() => setCurrentScreen('study')}>
              <Ionicons name={currentScreen === 'study' || currentScreen === 'settings' ? 'book' : 'book-outline'} size={24} color={currentScreen === 'study' || currentScreen === 'settings' ? COLORS.primary : COLORS.textMuted} />
              <Text style={[styles.tabLabel, (currentScreen === 'study' || currentScreen === 'settings') && styles.tabLabelActive]}>Study</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.tab} onPress={() => setCurrentScreen('stats')}>
              <Ionicons name={currentScreen === 'stats' ? 'stats-chart' : 'stats-chart-outline'} size={24} color={currentScreen === 'stats' ? COLORS.primary : COLORS.textMuted} />
              <Text style={[styles.tabLabel, currentScreen === 'stats' && styles.tabLabelActive]}>Stats</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </SafeAreaProvider>
  );
}

// ========== COUNTDOWN TIMER COMPONENT ==========
function CountdownTimer({ answeredTimestamp }) {
  const [timeLeft, setTimeLeft] = useState('');
  const [isExpired, setIsExpired] = useState(false);
  
  useEffect(() => {
    if (!answeredTimestamp) {
      setIsExpired(true);
      return;
    }
    
    const calculateTimeLeft = () => {
      const twentyFourHours = 24 * 60 * 60 * 1000;
      const unlockTime = answeredTimestamp + twentyFourHours;
      const diff = unlockTime - Date.now();
      
      if (diff <= 0) {
        setIsExpired(true);
        return '00:00:00';
      }
      
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    };
    
    setTimeLeft(calculateTimeLeft());
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);
    
    return () => clearInterval(timer);
  }, [answeredTimestamp]);
  
  if (isExpired) return null;
  
  return (
    <View style={styles.countdownPill}>
      <Ionicons name="alarm-outline" size={14} color={COLORS.primary} />
      <Text style={styles.countdownPillText}>{timeLeft}</Text>
    </View>
  );
}

// ========== STUDY SCREEN ==========
function StudyScreen({ masteryScore, correctAnswers, dailyStreak, studiedDays, missedIds, isPro, topicProgress, todayQuestionTimestamp, onTodayQuestion, onFreeTest, onQuickExam, onRandomSetExam, onMissedQuestions, onSettings, onPaywall, onDebugEntitlement, onTopicSelect }) {
  const weekDays = getWeekDays();
  // Conversion-optimized readiness: each correct answer = 1%, cap at 100
  const readinessPercent = Math.min(correctAnswers || 0, 100);
  const missedCount = missedIds?.length || 0;
  
  // Check if 24 hours have passed since answering
  const isOnCooldown = todayQuestionTimestamp && (Date.now() - todayQuestionTimestamp) < (24 * 60 * 60 * 1000);

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.headerSafeArea} edges={['top']}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Text style={styles.headerTitle}>Study</Text>
            <TouchableOpacity 
              style={styles.settingsBtn} 
              onPress={onSettings}
              // onLongPress={onDebugEntitlement} // Debug: uncomment to check entitlements
            >
              <Ionicons name="options-outline" size={24} color={COLORS.white} />
            </TouchableOpacity>
          </View>

          <Text style={styles.streakText}> {dailyStreak} days streak</Text>

          <View style={styles.calendarRow}>
            {weekDays.map((day) => {
              const wasStudied = studiedDays.includes(day.dateStr);
              return (
                <View key={day.dateStr} style={styles.calendarDay}>
                  <Text style={styles.calendarDayText}>{day.label}</Text>
                  <View style={[styles.calendarDateCircle, day.isToday && styles.calendarDateCircleActive]}>
                    <Text style={[styles.calendarDateText, day.isToday && styles.calendarDateTextActive]}>{day.date}</Text>
                  </View>
                  {wasStudied && <View style={styles.studiedDot} />}
                </View>
              );
            })}
          </View>

          <View style={styles.actionButtons}>
            <TouchableOpacity style={styles.unlockBtn} onPress={onPaywall}>
              <View style={styles.unlockBtnContent}>
                <Text style={styles.unlockBtnText}>Unlock all</Text>
                <View style={styles.unlockIconBadge}>
                  <Ionicons name="lock-open" size={20} color={COLORS.textDark} />
                </View>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.freeTestBtn} onPress={onFreeTest}>
              <Text style={styles.freeTestBtnText}>Take a free test</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Study by Topic Section */}
        <Text style={[styles.sectionTitle, { marginTop: 20, marginBottom: 12 }]}>All Topics</Text>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false} 
          contentContainerStyle={{ paddingRight: 16 }}
          style={{ marginHorizontal: -16, paddingLeft: 16 }}
        >
          {TOPICS.map((topic) => {
            const isLocked = !topic.isFree && !isPro;
            const isCompleted = topicProgress?.[topic.id]?.completed || false;
            const showLockIcon = isLocked && topic.id > 4;
            const isHighlighted = topic.id <= 4;
            const questionIds = getTopicQuestionIds(topic);
            return (
              <TouchableOpacity
                key={topic.id}
                style={[styles.topicCard, isHighlighted && styles.topicCardFree]}
                onPress={() => {
                  if (isLocked) {
                    onPaywall();
                  } else {
                    onTopicSelect(topic);
                  }
                }}
                activeOpacity={0.8}
              >
                <View style={styles.topicCardHeader}>
                  <View style={[styles.topicIconCircle, isHighlighted && styles.topicIconCircleFree]}>
                    <Ionicons name={topic.icon} size={18} color={isHighlighted ? COLORS.primary : COLORS.textMuted} />
                  </View>
                  {isCompleted ? (
                    <View style={styles.topicCheckCircleCompleted}>
                      <Ionicons name="checkmark" size={14} color={COLORS.white} />
                    </View>
                  ) : showLockIcon ? (
                    <Ionicons name="lock-open" size={16} color={COLORS.textMuted} />
                  ) : (
                    <View style={styles.topicCheckCircle}>
                      <View style={styles.topicCheckCircleInner} />
                    </View>
                  )}
                </View>
                <Text style={[styles.topicCardTitle, isHighlighted && styles.topicCardTitleFree]} numberOfLines={2}>
                  {topic.title}
                </Text>
                <Text style={styles.topicCardCount}>{questionIds.length} questions</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Unlock All Topics button - commented out for testing
        <TouchableOpacity style={styles.unlockTopicsBtn} onPress={onPaywall}>
          <Ionicons name="lock-open" size={18} color={COLORS.white} />
          <Text style={styles.unlockTopicsBtnText}>Unlock All Topics</Text>
        </TouchableOpacity>
        */}

        <View style={[styles.readinessCard, { marginTop: 24 }]}>
          <View style={styles.readinessLeft}>
            <ProgressCircle percent={readinessPercent} size={84} />
          </View>
          <View style={styles.readinessRight}>
            <Text style={styles.readinessTitle}>Notary: Readiness Score</Text>
            <Text style={styles.readinessSubtitleGold}>{readinessPercent}% complete</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}> NY Notary Exam Modes</Text>

        <View style={styles.quizGrid}>
          <TouchableOpacity style={[styles.quizCard, styles.quizCardYellow, isOnCooldown && styles.quizCardWithTimer]} onPress={onTodayQuestion}>
            {!isOnCooldown ? (
              <View style={styles.tryMeBadge}>
                <Text style={styles.tryMeText}>TRY ME!</Text>
              </View>
            ) : (
              <View style={styles.completedBadge}>
                <Ionicons name="checkmark-circle" size={14} color={COLORS.green} />
                <Text style={styles.completedText}>DONE</Text>
              </View>
            )}
            {isOnCooldown && (
              <View style={styles.quizCardIconTopRight}>
                <Ionicons name="calendar" size={20} color={COLORS.primary} />
              </View>
            )}
            <Text style={styles.quizCardTitle}>Today's</Text>
            <Text style={styles.quizCardTitle}>question</Text>
            {!isOnCooldown && (
              <View style={styles.quizCardIconContainer}>
                <Ionicons name="calendar" size={28} color={COLORS.primary} />
              </View>
            )}
            {isOnCooldown && <CountdownTimer answeredTimestamp={todayQuestionTimestamp} />}
          </TouchableOpacity>

          <TouchableOpacity style={styles.quizCard} onPress={isPro ? onQuickExam : onPaywall}>
            {!isPro && <View style={styles.starBadge}><Ionicons name="star" size={14} color={COLORS.accent} /></View>}
            <Text style={styles.quizCardSubtitle}>10 questions</Text>
            <Text style={styles.quizCardTitle}>Quick Exam</Text>
            <Text style={styles.quizCardNumber}>10</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.quizCard} onPress={isPro ? onRandomSetExam : onPaywall}>
            {!isPro && <View style={styles.starBadge}><Ionicons name="star" size={14} color={COLORS.accent} /></View>}
            <Text style={styles.quizCardTitle}>Random Set</Text>
            <Text style={styles.quizCardTitle}>Exam</Text>
            <View style={styles.quizCardIconContainer}>
              <Ionicons name="shuffle" size={28} color={COLORS.primary} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.quizCard} onPress={isPro ? onMissedQuestions : onPaywall}>
            {!isPro && <View style={styles.starBadge}><Ionicons name="star" size={14} color={COLORS.accent} /></View>}
            {missedCount > 0 && (
              <View style={styles.missedCountBadge}>
                <Text style={styles.missedCountText}>{missedCount}</Text>
              </View>
            )}
            <Text style={styles.quizCardTitle}>Missed</Text>
            <Text style={styles.quizCardTitle}>Questions</Text>
            <View style={styles.quizCardIconContainer}>
              <Ionicons name="close" size={28} color="#EF4444" />
            </View>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.promoCard} onPress={onPaywall}>
          <View style={styles.promoContent}>
            <Text style={styles.promoTitle}>Pass your NY Notary Exam</Text>
            <Text style={styles.promoTitle}>with 100% assurance</Text>
            <View style={styles.promoBtn}>
              <Text style={styles.promoBtnText}>Learn more</Text>
            </View>
          </View>
          <Text style={styles.promoEmoji}>🏆</Text>
        </TouchableOpacity>

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

// ========== QUIZ SCREEN ==========
function QuizScreen({ questions, title, onFinish, onBack }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedList, setMissedList] = useState([]);
  const [correctList, setCorrectList] = useState([]);

  const current = questions[currentIndex];
  const isLast = currentIndex === questions.length - 1;
  const progress = (currentIndex + 1) / questions.length;

  const handleAnswer = (index) => {
    if (answered) return;
    setSelectedAnswer(index);
    setAnswered(true);
    if (index === current.a) {
      setCorrectCount(c => c + 1);
      setCorrectList(c => [...c, current.id]);
    } else {
      setMissedList(m => [...m, current.id]);
    }
  };

  const handleNext = () => {
    if (isLast) {
      onFinish(correctCount, questions.length, missedList, correctList);
      return;
    }
    setCurrentIndex(i => i + 1);
    setSelectedAnswer(null);
    setAnswered(false);
  };

  const handleFinish = () => {
    onFinish(correctCount, questions.length, missedList, correctList);
  };

  const getOptionStyle = (index) => {
    if (!answered) return styles.quizOption;
    if (index === current.a) return [styles.quizOption, styles.quizOptionCorrect];
    if (index === selectedAnswer && index !== current.a) return [styles.quizOption, styles.quizOptionWrong];
    return styles.quizOption;
  };

  const getOptionTextStyle = (index) => {
    if (!answered) return styles.quizOptionText;
    if (index === current.a) return [styles.quizOptionText, { color: COLORS.white }];
    if (index === selectedAnswer && index !== current.a) return [styles.quizOptionText, { color: COLORS.white }];
    return styles.quizOptionText;
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.headerSafeArea} edges={['top']}>
        <View style={styles.quizHeader}>
          <TouchableOpacity onPress={onBack} style={styles.quizBackBtn}>
            <Ionicons name="chevron-back" size={28} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.quizHeaderTitle}>{title}</Text>
          <Ionicons name="bookmark-outline" size={24} color={COLORS.white} />
        </View>
        <View style={styles.quizProgressBar}>
          <View style={[styles.quizProgressFill, { width: `${progress * 100}%` }]} />
        </View>
      </SafeAreaView>

      <ScrollView style={styles.quizContent} contentContainerStyle={{ paddingBottom: 40 }}>
        <Text style={styles.quizCounter}>Question {currentIndex + 1} of {questions.length}</Text>
        <Text style={styles.quizQuestionText}>{current.q}</Text>

        {current.o.map((option, idx) => (
          <TouchableOpacity
            key={idx}
            style={getOptionStyle(idx)}
            onPress={() => handleAnswer(idx)}
            activeOpacity={answered ? 1 : 0.7}
          >
            <Text style={getOptionTextStyle(idx)}>{option}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {answered && (
        <View style={styles.quizBottomBar}>
          <TouchableOpacity style={styles.backToStudyBtn} onPress={isLast ? handleFinish : handleNext}>
            <Text style={styles.backToStudyText}>{isLast ? 'Back to studying' : 'Next question'}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

// ========== RESULTS SCREEN ==========
function ResultsScreen({ results, onHome, onPaywall }) {
  if (!results) return null;
  const { correct, total } = results;
  const passed = correct >= Math.ceil(total * 0.7);

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.headerSafeArea} edges={['top']}>
        <View style={styles.resultsHeader}>
          <Text style={styles.resultsHeaderTitle}>Test Results</Text>
        </View>
      </SafeAreaView>
      <View style={styles.resultsBody}>
        <View style={styles.resultsScoreCircle}>
          <Text style={styles.resultsScoreText}>{correct}/{total}</Text>
        </View>
        <Text style={[styles.resultsVerdict, { color: passed ? COLORS.green : COLORS.red }]}>
          {passed ? '🎉 Passed!' : '📚 Keep Studying'}
        </Text>
        <Text style={styles.resultsSubtext}>
          {passed ? 'Great job! You\'re on the right track.' : 'Don\'t worry, practice makes perfect!'}
        </Text>
        <Text style={styles.resultsPromo}>
          Unlock all {QUESTIONS.length} questions to maximize your exam readiness
        </Text>
        <TouchableOpacity style={styles.resultsUnlockBtn} onPress={onPaywall}>
          <Text style={styles.resultsUnlockText}>Unlock All Questions</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.resultsHomeBtn} onPress={onHome}>
          <Text style={styles.resultsHomeText}>Back to studying</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ========== STATS SCREEN ==========
function StatsScreen({ masteryScore, totalTests, correctAnswers, answeredQuestions, dailyStreak, longestStreak, onPaywall }) {
  const passRate = answeredQuestions > 0 ? Math.round((correctAnswers / answeredQuestions) * 100) : 0;
  // Gauge percentages: outer=tests(max 20), middle=correct(max total questions), inner=answered(max total questions)
  const outerPct = Math.min(Math.round((totalTests / 20) * 100), 100);
  const middlePct = Math.min(Math.round((correctAnswers / QUESTIONS.length) * 100), 100);
  const innerPct = Math.min(Math.round((answeredQuestions / QUESTIONS.length) * 100), 100);
  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.statsHeaderSafeArea} edges={['top']}>
        <View style={styles.statsHeader}>
          <Text style={styles.statsHeaderTitle}>Stats</Text>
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
        <View style={styles.statsSummary}>
          <View style={styles.statsSummaryItem}>
            <Text style={styles.statsSummaryLabel}>Tests taken</Text>
            <View style={styles.statsDot} />
            <Text style={styles.statsSummaryValue}>{totalTests}</Text>
          </View>
          <View style={styles.statsSummaryItem}>
            <Text style={styles.statsSummaryLabel}>Correct answers</Text>
            <View style={[styles.statsDot, { backgroundColor: COLORS.accent }]} />
            <Text style={styles.statsSummaryValue}>{correctAnswers}</Text>
          </View>
          <View style={styles.statsSummaryItem}>
            <Text style={styles.statsSummaryLabel}>Questions taken</Text>
            <View style={[styles.statsDot, { backgroundColor: '#EF4444' }]} />
            <Text style={styles.statsSummaryValue}>{answeredQuestions}</Text>
          </View>
        </View>

        <View style={styles.gaugeContainer}>
          <GaugeArcs outerPct={outerPct} middlePct={middlePct} innerPct={innerPct} />
          <View style={{ position: 'absolute', bottom: 10, alignItems: 'center' }}>
            <Text style={{ fontSize: 22, fontFamily: 'Inter_700Bold', color: COLORS.textDark }}>{masteryScore}%</Text>
            <Text style={{ fontSize: 11, fontFamily: 'Inter_500Medium', color: COLORS.textMuted }}>readiness</Text>
          </View>
        </View>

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
            <Text style={styles.statsRowValue}>{longestStreak} days</Text>
          </View>
          <View style={styles.statsDivider} />
          <View style={styles.statsRow}>
            <Text style={styles.statsRowLabel}>Learned Exam Sets</Text>
            <Text style={styles.statsRowValue}>0</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.promoCard} onPress={onPaywall}>
          <View style={styles.promoContent}>
            <Text style={styles.promoTitle}>Pass your NY Notary Exam</Text>
            <Text style={styles.promoTitle}>with 100% assurance</Text>
            <View style={styles.promoBtn}>
              <Text style={styles.promoBtnText}>Learn more</Text>
            </View>
          </View>
          <Text style={styles.promoEmoji}>🏆</Text>
        </TouchableOpacity>

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

// ========== SETTINGS SCREEN ==========
function SettingsScreen({ onBack, onPaywall }) {
  const openUrl = (url) => {
    Linking.openURL(url).catch(() => Alert.alert('Error', 'Could not open link.'));
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.headerSafeArea} edges={['top']}>
        <View style={styles.settingsHeader}>
          <TouchableOpacity onPress={onBack} style={styles.settingsBackBtn}>
            <Ionicons name="chevron-back" size={28} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.settingsHeaderTitle}>Settings</Text>
          <View style={{ width: 36 }} />
        </View>
      </SafeAreaView>

      <ScrollView style={styles.settingsContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.settingsLabel}>Your locale</Text>
        <Text style={styles.settingsValue}>🇺🇸 United States, New York</Text>

        <Text style={[styles.settingsLabel, { marginTop: 20 }]}>Your language</Text>
        <Text style={styles.settingsValue}>🇬🇧 English</Text>

        <TouchableOpacity style={styles.settingsUnlockCard} onPress={onPaywall}>
          <View>
            <Text style={styles.settingsUnlockSmall}>Unlock</Text>
            <Text style={styles.settingsUnlockLarge}>Premium</Text>
          </View>
          <Ionicons name="lock-closed" size={24} color={COLORS.textDark} />
        </TouchableOpacity>

        <View style={styles.settingsList}>
          <View style={styles.settingsRow}>
            <Text style={styles.settingsRowLabel}>Exam mode</Text>
            <Text style={styles.settingsRowValue}>Full set</Text>
          </View>
          <View style={styles.settingsDivider} />
          <View style={styles.settingsRow}>
            <Text style={styles.settingsRowLabel}>Locale</Text>
            <Text style={styles.settingsRowValue}>🇺🇸 NY, USA</Text>
          </View>
          <View style={styles.settingsDivider} />
          <View style={styles.settingsRow}>
            <Text style={styles.settingsRowLabel}>Topics</Text>
            <Text style={styles.settingsRowValue}>All</Text>
          </View>
          <View style={styles.settingsDivider} />
          <TouchableOpacity style={styles.settingsRow} onPress={() => openUrl(APPLE_EULA_URL)} activeOpacity={0.7}>
            <Text style={styles.settingsRowLabel}>Terms of use</Text>
            <Ionicons name="chevron-forward" size={22} color={COLORS.textMuted} />
          </TouchableOpacity>
          <View style={styles.settingsDivider} />
          <TouchableOpacity style={styles.settingsRow} onPress={() => openUrl(PRIVACY_POLICY_URL)} activeOpacity={0.7}>
            <Text style={styles.settingsRowLabel}>Privacy policy</Text>
            <Ionicons name="chevron-forward" size={22} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

// ========== TOPIC DETAIL SCREEN ==========
function TopicDetailScreen({ topic, topicProgress, onBack, onStartExam, onPaywall }) {
  const questionIds = getTopicQuestionIds(topic);
  const questionCount = questionIds.length;
  const progress = topicProgress?.[topic.id];
  const passRate = progress?.percentage || 0;
  const incorrectCount = progress?.missedIds?.length || 0;
  const isCompleted = progress?.completed || false;
  
  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.headerSafeArea} edges={['top']}>
        <View style={styles.topicDetailHeader}>
          <TouchableOpacity onPress={onBack} style={styles.topicDetailBackBtn}>
            <Ionicons name="chevron-back" size={28} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.topicDetailHeaderTitle}>{topic.title}</Text>
          <View style={{ width: 36 }} />
        </View>
        <View style={styles.topicDetailPassRate}>
          <View style={styles.topicDetailPassRateRow}>
            <Text style={styles.topicDetailPassRateLabel}>Pass rate</Text>
            <Text style={styles.topicDetailPassRateValue}>{passRate}%</Text>
          </View>
          <View style={styles.topicDetailProgressTrack}>
            <View style={[styles.topicDetailProgressFill, { width: `${passRate}%` }]} />
          </View>
        </View>
      </SafeAreaView>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topicFilterRow}>
          <TouchableOpacity style={styles.topicFilterBtn}>
            <Ionicons name="bookmark" size={16} color={COLORS.primary} />
            <Text style={styles.topicFilterBtnText}>Saved</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.topicFilterBtn}>
            <Ionicons name="close" size={16} color={COLORS.red} />
            <Text style={styles.topicFilterBtnText}>Incorrect{incorrectCount > 0 ? ` (${incorrectCount})` : ''}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.topicTestCard} onPress={onStartExam} activeOpacity={0.8}>
          <Text style={styles.topicTestCardNumber}>01</Text>
          <View style={styles.topicTestCardContent}>
            <Text style={styles.topicTestCardQuestions}>{questionCount} questions</Text>
            <View style={styles.topicTestCardProgress}>
              <View style={[styles.topicTestCardProgressFill, { width: `${passRate}%` }]} />
            </View>
          </View>
          {isCompleted ? (
            <View style={[styles.topicTestCardArrow, { backgroundColor: COLORS.green }]}>
              <Ionicons name="checkmark" size={20} color={COLORS.white} />
            </View>
          ) : (
            <View style={styles.topicTestCardArrow}>
              <Ionicons name="arrow-forward" size={20} color={COLORS.white} />
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.topicPromoCard} onPress={onPaywall}>
          <View style={styles.topicPromoContent}>
            <Text style={styles.topicPromoTitle}>Pass your NY Notary exam</Text>
            <Text style={styles.topicPromoTitle}>with 100% assurance</Text>
            <View style={styles.topicPromoBtn}>
              <Text style={styles.topicPromoBtnText}>Learn more</Text>
            </View>
          </View>
          <Text style={styles.topicPromoEmoji}>🏆</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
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
    fontSize: 34,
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
    flex: 1.1,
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

  // ===== TOPIC CARDS =====
  topicCard: {
    width: 160,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 16,
    marginRight: 12,
    minHeight: 145,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  topicCardFree: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1.5,
    borderColor: '#C7D2FE',
  },
  topicCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  topicIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topicIconCircleFree: {
    backgroundColor: '#C7D2FE',
  },
  topicCheckCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topicCheckCircleCompleted: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.green,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topicCheckCircleInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'transparent',
  },
  topicCardTitle: {
    fontSize: 15,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
    lineHeight: 20,
    marginBottom: 6,
  },
  topicCardTitleFree: {
    color: COLORS.primary,
  },
  topicCardCount: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textMuted,
  },
  unlockTopicsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    width: '90%',
    backgroundColor: COLORS.green,
    borderRadius: 24,
    paddingVertical: 14,
    marginTop: 16,
    marginBottom: 8,
    gap: 8,
  },
  unlockTopicsBtnText: {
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
  // progressRing and progressText replaced by ProgressCircle SVG component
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
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
    color: 'rgba(255,255,255,0.7)',
  },
  readinessSubtitleGold: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: '#FACC15',
  },

  // ===== SECTION TITLE =====
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
    marginBottom: 16,
  },

  // ===== QUIZ GRID =====
  quizGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  quizCard: {
    width: (width - 46) / 2,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 18,
    minHeight: 135,
    justifyContent: 'flex-end',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  quizCardYellow: {
    backgroundColor: COLORS.cardYellow,
    borderWidth: 1.5,
    borderColor: COLORS.cardYellowBorder,
  },
  quizCardWithTimer: {
    minHeight: 155,
    paddingTop: 40,
  },
  tryMeBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  tryMeText: {
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
    letterSpacing: 0.5,
  },
  completedBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
    marginTop: -2,
    marginBottom: 12,
  },
  completedText: {
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
    color: COLORS.green,
  },
  countdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(59, 76, 202, 0.15)',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 6,
    marginTop: 12,
    alignSelf: 'stretch',
  },
  countdownPillText: {
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
    color: COLORS.primary,
    letterSpacing: 0.5,
  },
  quizCardIconTopRight: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  missedCountBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  missedCountText: {
    fontSize: 12,
    fontFamily: 'Inter_700Bold',
    color: '#DC2626',
  },
  quizCardTitle: {
    fontSize: 19,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
    lineHeight: 24,
  },
  quizCardSubtitle: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  quizCardIconContainer: {
    position: 'absolute',
    bottom: 14,
    right: 14,
  },
  quizCardNumber: {
    position: 'absolute',
    bottom: 14,
    right: 14,
    fontSize: 36,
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
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
    lineHeight: 26,
  },
  promoBtn: {
    backgroundColor: COLORS.greenDark,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 14,
    alignSelf: 'flex-start',
  },
  promoBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    color: COLORS.white,
  },
  promoEmoji: {
    fontSize: 52,
    marginLeft: 12,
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
    fontSize: 16,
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

  // ===== SETTINGS =====
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.primary,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingBottom: 28,
  },
  settingsBackBtn: {
    padding: 4,
  },
  settingsHeaderTitle: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
  },
  settingsContent: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 20,
  },
  settingsLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  settingsValue: {
    fontSize: 17,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
    marginBottom: 4,
  },
  settingsUnlockCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.accent,
    borderRadius: 16,
    padding: 20,
    marginTop: 24,
  },
  settingsUnlockSmall: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textDark,
    marginBottom: 2,
  },
  settingsUnlockLarge: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
  },
  settingsList: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    marginTop: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  settingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 20,
    backgroundColor: COLORS.white,
  },
  settingsRowLabel: {
    fontSize: 17,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textDark,
  },
  settingsRowValue: {
    fontSize: 17,
    fontFamily: 'Inter_600SemiBold',
    color: COLORS.primary,
  },
  settingsDivider: {
    height: 1,
    backgroundColor: COLORS.border,
  },

  // ===== TOPIC DETAIL =====
  topicDetailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.primary,
  },
  topicDetailBackBtn: {
    padding: 4,
  },
  topicDetailHeaderTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
    flex: 1,
    textAlign: 'center',
  },
  topicDetailPassRate: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  topicDetailPassRateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  topicDetailPassRateLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    color: 'rgba(255,255,255,0.8)',
  },
  topicDetailPassRateValue: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
  },
  topicDetailProgressTrack: {
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  topicDetailProgressFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
    borderRadius: 4,
  },
  topicFilterRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    marginBottom: 24,
  },
  topicFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  topicFilterBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    color: COLORS.textDark,
  },
  topicTestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  topicTestCardNumber: {
    fontSize: 36,
    fontFamily: 'Inter_700Bold',
    color: COLORS.border,
    marginRight: 16,
  },
  topicTestCardContent: {
    flex: 1,
  },
  topicTestCardQuestions: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    color: COLORS.textDark,
    marginBottom: 8,
  },
  topicTestCardProgress: {
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    overflow: 'hidden',
  },
  topicTestCardProgressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 2,
  },
  topicTestCardArrow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
  },
  topicPromoCard: {
    backgroundColor: COLORS.green,
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  topicPromoContent: {
    flex: 1,
  },
  topicPromoTitle: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
    lineHeight: 24,
  },
  topicPromoBtn: {
    backgroundColor: COLORS.greenDark,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 12,
    alignSelf: 'flex-start',
  },
  topicPromoBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
    color: COLORS.white,
  },
  topicPromoEmoji: {
    fontSize: 48,
    marginLeft: 10,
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

  // ===== STUDIED DOT =====
  studiedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.green,
    marginTop: 4,
  },

  // ===== LOCK BADGE =====
  lockBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  starBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
  },

  // ===== QUIZ SCREEN =====
  quizHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.primary,
  },
  quizBackBtn: {
    padding: 4,
  },
  quizHeaderTitle: {
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
  },
  quizProgressBar: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  quizProgressFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
  },
  quizContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  quizCounter: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textMuted,
    marginBottom: 12,
  },
  quizQuestionText: {
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
    lineHeight: 28,
    marginBottom: 28,
  },
  quizOption: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    paddingVertical: 18,
    paddingHorizontal: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  quizOptionCorrect: {
    backgroundColor: '#86D67C',
    borderColor: '#86D67C',
  },
  quizOptionWrong: {
    backgroundColor: '#F87171',
    borderColor: '#F87171',
  },
  quizOptionText: {
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textDark,
    lineHeight: 22,
  },
  quizBottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 36 : 20,
    backgroundColor: COLORS.background,
  },
  backToStudyBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
  },
  backToStudyText: {
    fontSize: 17,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
  },

  // ===== RESULTS SCREEN =====
  resultsHeader: {
    backgroundColor: COLORS.primary,
    paddingVertical: 18,
    alignItems: 'center',
  },
  resultsHeaderTitle: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
    color: COLORS.white,
  },
  resultsBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  resultsScoreCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 8,
    borderColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  resultsScoreText: {
    fontSize: 36,
    fontFamily: 'Inter_700Bold',
    color: COLORS.primary,
  },
  resultsVerdict: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
    marginBottom: 8,
  },
  resultsSubtext: {
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: 32,
  },
  resultsPromo: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: 16,
  },
  resultsUnlockBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 40,
    marginBottom: 12,
    width: '100%',
    alignItems: 'center',
  },
  resultsUnlockText: {
    fontSize: 17,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
  },
  resultsHomeBtn: {
    paddingVertical: 14,
  },
  resultsHomeText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    color: COLORS.primary,
  },
});
