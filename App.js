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
const PRIVACY_POLICY_URL = 'https://various-golf-5ef.notion.site/CA-Notary-Privacy-Policy-3044715154f580a691fec105e785b0b2?pvs=74';

// ========== REVENUECAT CONFIG ==========
const REVENUECAT_API_KEY = 'appl_JldHlyPucQbNqaelPzRSBkaWxxb';
const ENTITLEMENT_ID = 'CA Notary Prep Pro';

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

// ========== TOPICS DATA (grouped by CA Notary Handbook chapters) ==========
const TOPICS = [
  { id: 1, title: "Appointments & Qualifications", icon: "person-add", questionIds: [1, 4, 6, 13, 22, 27, 28, 30, 31, 39, 40, 41, 51, 69, 93, 95, 103, 104, 105, 119, 128, 132], isFree: true },
  { id: 2, title: "Proper ID & Witnesses", icon: "card", questionIds: [10, 12, 33, 34, 36, 53, 63, 64, 65, 68, 85, 86, 91, 96, 114, 125, 126, 127, 131], isFree: false },
  { id: 3, title: "Notarial Acts", icon: "document-text", questionIds: [2, 9, 21, 24, 26, 35, 46, 48, 54, 55, 56, 59, 60, 61, 67, 80, 92, 94, 106, 107, 111, 112, 120, 121, 123, 124, 130, 133], isFree: false },
  { id: 4, title: "Journal & Seal", icon: "book", questionIds: [14, 15, 18, 25, 29, 62, 66, 72, 75, 77, 79, 82, 83, 87, 88, 89, 108, 113, 116, 117], isFree: false },
  { id: 5, title: "Fees & Ethics", icon: "cash", questionIds: [16, 23, 43, 44, 45, 47, 49, 50, 58, 70, 73, 74, 90, 97, 98, 100, 101, 102, 110, 134, 135, 136], isFree: false },
  { id: 6, title: "Penalties & Illegal Practices", icon: "warning", questionIds: [3, 5, 7, 8, 11, 17, 19, 20, 32, 37, 38, 42, 52, 57, 71, 78, 81, 84, 99, 109, 115, 118, 129, 137, 138], isFree: false },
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

// ========== QUESTION BANK (138 questions) ==========
const QUESTIONS = [
  { id: 1, q: "What is one requirement for becoming a California Notary Public?", o: ["Be under 18 years of age", "Have a criminal record", "Not pass an exam", "Be a legal resident of California"], a: 3 },
  { id: 2, q: "Your jurisdiction will be:", o: ["The entire state of California", "The county in which you live", "The city in which you work", "The entire United States"], a: 0 },
  { id: 3, q: "A possible penalty for committing perjury is:", o: ["2 years in prison", "3 years in prison", "4 years in prison", "Any of the above"], a: 3 },
  { id: 4, q: "You have how many days to take your oath of office after your commencement date:", o: ["6 months", "10 days", "30 days", "None of the above"], a: 2 },
  { id: 5, q: "If you request a new Certificate of Authorization, the State of California must respond within:", o: ["One month", "5 days", "One year", "30 days"], a: 1 },
  { id: 6, q: "The agency of the State that will give you the new certificate is the:", o: ["Corporation Commissioner", "Bureau of Notary Publics", "Secretary of State", "Department of Real Estate"], a: 2 },
  { id: 7, q: "Using the words notario publico:", o: ["Is encouraged", "Is legal in California", "Is prohibited", "Indicates lingual ability"], a: 2 },
  { id: 8, q: "If a notary willingly and knowingly notarizes a real estate document that they know to be fraudulent, they are guilty of a:", o: ["Misdemeanor", "Lis pendes", "Carpe diem", "Felony"], a: 3 },
  { id: 9, q: "Death Certificates:", o: ["Must be notarized", "Are not notarized", "Are filed with the IRS", "All of the above"], a: 1 },
  { id: 10, q: "A subscribing witness can bring you a:", o: ["Quit Claim Deed", "Grant Deed", "Mortgage", "Homestead Declaration"], a: 3 },
  { id: 11, q: "The penalty for stating a known false fact as true is now", o: ["$750", "$1,500", "$10,000", "$75,000"], a: 2 },
  { id: 12, q: "Two credible witnesses", o: ["Are not allowed", "Must be over 21", "Must be fingerprinted", "None of the above"], a: 3 },
  { id: 13, q: "When do you officially become a notary?", o: ["When you pass the exam", "When the Secretary of State sends your commission", "When you do your first certificate", "When your oath and bond are filed"], a: 3 },
  { id: 14, q: "The notary stamp may be:", o: ["Triangle", "Rectangular", "Only a circle", "None of the above"], a: 1 },
  { id: 15, q: "The size of the stamp could be:", o: ["A 6-foot diameter", "1 inch in width by 2 ½ inches in length", "2 ½ inches by 6 inches", "One foot square"], a: 1 },
  { id: 16, q: "If you are one of the following concerning a document, you must not notarize it:", o: ["Agent", "Employer", "Lawyer", "Trustor or Trustee"], a: 3 },
  { id: 17, q: "The fine for overcharging for a non-immigration form is:", o: ["Up to $10", "Up to $1,000", "Up to $75,000", "Up to $750"], a: 3 },
  { id: 18, q: "The fine for failing to notify the State that your stamp or journal was lost is:", o: ["Up to $10", "Up to $1,000", "Up to $1,500", "Up to $750"], a: 2 },
  { id: 19, q: "Willful failure to provide a peace officer with a journal when requested is punishable by a civil penalty of up to:", o: ["$750", "$1,500", "$500", "$2,500"], a: 3 },
  { id: 20, q: "What is the fine for failing to post signs in English and in the other language that you use that you are not an attorney and cannot give legal advice:", o: ["Up to $750 fine", "Up to $1,500 fine and at least one year suspension of commission and on second time – revocation of commission for life", "Two – four years in prison", "$75,000 fine"], a: 1 },
  { id: 21, q: "When a regulation states 30 days it means:", o: ["Calendar days", "Business days", "a & b", "None of the above"], a: 0 },
  { id: 22, q: "Your commission is dated 9/1/05 and you get your oath filed on 9/25/05. Your commission will expire:", o: ["Immediately – you were too late", "8/31/09", "9/24/05", "9/1/15"], a: 1 },
  { id: 23, q: "The fee for notarizing a circulator's affidavit is:", o: ["$0", "$10.00", "$5.00", "Negotiable"], a: 0 },
  { id: 24, q: "A notary can certify a copy of a power of attorney according to the:", o: ["Civil Code", "Probate Code", "Bus. & Prof. Code", "Notary Public Code"], a: 1 },
  { id: 25, q: "You may turn your journal over to:", o: ["Your Employer", "No one", "A Peace Officer with probable cause", "An Auditor"], a: 2 },
  { id: 26, q: "During the signature by mark process, how many people write the name of the X signer:", o: ["At least three", "Two", "One", "None"], a: 2 },
  { id: 27, q: "If you move, you must contact the:", o: ["Secretary of State", "Your employer", "County Clerk", "Department of Notary Public"], a: 0 },
  { id: 28, q: "If you move, you must contact the proper authority within:", o: ["1 day", "10 days", "30 days", "6 months"], a: 2 },
  { id: 29, q: "If you give up your journal to a proper authority, you must notify the Secretary of State within:", o: ["1 day", "10 days", "30 days", "1 month"], a: 1 },
  { id: 30, q: "A commission is valid for ______ years:", o: ["1 year", "2 years", "4 years", "12 years"], a: 2 },
  { id: 31, q: "Your 4-year notary bond is worth:", o: ["$15,000", "$750", "$75,000", "$1,500"], a: 0 },
  { id: 32, q: "The statute of limitations for making a statement known to be false is:", o: ["One year", "Two years", "Three years", "Four years"], a: 3 },
  { id: 33, q: "To be acceptable, ID's must be current or issued within the past:", o: ["1 year", "2 years", "5 years", "10 years"], a: 2 },
  { id: 34, q: "What does not need to be on a passport?", o: ["Picture of holder", "Holder's signature", "Notary's signature", "Date of issue"], a: 2 },
  { id: 35, q: "Notary certificates are signed by:", o: ["Notary", "Secretary of State", "Client", "Lender"], a: 0 },
  { id: 36, q: "An ID needs the holder's:", o: ["Picture", "Signature", "Physical Description", "All of the above"], a: 3 },
  { id: 37, q: "When taking an oath:", o: ["Signer must raise right hand", "Signer must pay extra fee", "Signer must repeat oath", "Raising right hand is not required"], a: 3 },
  { id: 38, q: "Notaries must:", o: ["Keep a photocopy of every document notarized", "Keep their stamp and journal under their direct control", "Refuse service to a homeless individual", "None of the above"], a: 1 },
  { id: 39, q: "When you resign a commission, you deliver all your papers to:", o: ["Secretary of State", "County Clerk where your current oath is on file", "Your employer", "None of the above"], a: 1 },
  { id: 40, q: "If you fail to file the oath and bond on time:", o: ["Your commission is void", "You must pay $20 to reapply", "You must complete a new application", "All of the above"], a: 3 },
  { id: 41, q: "A notary seeking reappointment must retake the notary exam:", o: ["Any time after you have to pay a fine", "Never", "Every 4 years", "None of the above"], a: 2 },
  { id: 42, q: "The fine for willful failure to notify the Secretary of State of an address or name change is:", o: ["$500", "$750", "$1,500", "$15,000"], a: 0 },
  { id: 43, q: "Notaries can withhold services:", o: ["When their employer limits services to transactions related to the employer's business", "When a document is incomplete", "When they believe someone does not understand what they are signing", "All of the above"], a: 3 },
  { id: 44, q: "Which is the true statement?", o: ["It is the notary's duty to draft power of attorney, mortgages and deeds when requested", "A notary does not have to charge a fee", "Holographic wills must be notarized to be valid", "Holographic"], a: 1 },
  { id: 45, q: "A notary may:", o: ["Notarize a document in a foreign language", "Not notarize documents that he or she will sign as corporate officers", "Notarize relative's documents", "All of the above"], a: 3 },
  { id: 46, q: "Signers of the following documents must leave a right thumbprint:", o: ["Homestead Declaration", "Power of Attorney", "Trust Deed for real estate", "b & c"], a: 3 },
  { id: 47, q: "A notary is obligated to:", o: ["Reimburse a surety company for bond funds paid out", "Determine whether a signer has authority to sign as a corporate officer", "Let their employer hold their seal if they paid for it", "Use the all-purpose certificate for a jurat"], a: 0 },
  { id: 48, q: "An affirmation is:", o: ["Jurat", "Legal equivalent of an oath but has no referral to a Supreme Being", "Never used", "All of the above"], a: 1 },
  { id: 49, q: "A non-attorney notary (qualified & bonded as an immigration consultant) may charge up to $10 for:", o: ["Completing a person's immigration application", "Oaths and affirmation", "Per signature on a Jurat", "All of the above"], a: 3 },
  { id: 50, q: "A notary may not notarize:", o: ["When they are the attorney who drafted the papers", "When they are a real estate agent who sold the property", "For a spouse", "When they are a mortgagor in a transaction"], a: 3 },
  { id: 51, q: "For a first-time applicant to get a commission they:", o: ["Must pass an exam", "Be fingerprinted", "Be at least 18 years of age", "All of the above"], a: 3 },
  { id: 52, q: "A certificate of authorization may be gotten:", o: ["From the governor's office", "From the Department of Real Estate", "From the Secretary of State", "None of the above"], a: 2 },
  { id: 53, q: "Satisfactory evidence of identity means relying on either:", o: ["ID cards", "Credible identifying witnesses", "Business card photos", "a and b"], a: 3 },
  { id: 54, q: "A California Notary may:", o: ["Advertise they are immigration consultants", "Take depositions and affidavits", "Certify a copy of a foreign birth certificate", "Normally notarize a will"], a: 1 },
  { id: 55, q: "An oath is:", o: ["An affirmation", "Never used", "A solemn spoken pledge", "a and c"], a: 3 },
  { id: 56, q: "A certified copy certifies that the reproduction:", o: ["Is accurate", "Is never done", "Can be charged $30", "None of the above"], a: 0 },
  { id: 57, q: "Influencing a notary to perform improperly is a:", o: ["Moral Turpitude Felony", "Misdemeanor", "Felony", "Infraction"], a: 1 },
  { id: 58, q: "Notaries shall not perform notary actions if they are:", o: ["An Attorney", "An Employee", "Named as a principal in a financial transaction", "An Agent"], a: 2 },
  { id: 59, q: "Which of the following is signed in the presence of the notary:", o: ["Acknowledgment", "Jurat", "Certificate", "None of the above"], a: 1 },
  { id: 60, q: "An acknowledgment certifies that under penalty of perjury:", o: ["Signer's identity was satisfactorily proven to notary", "The signer admits that they signed the document", "The signer appeared before the notary", "All of the above"], a: 3 },
  { id: 61, q: "A man inherits a property in Alabama with his sister and they must send an affidavit to the court. He can have a friend notarize his signature and:", o: ["He can notarize his sister's signature", "He can notarize both signatures", "He can never notarize an Alabama document", "He can't do either notarization"], a: 3 },
  { id: 62, q: "Notaries obtain their seals from the:", o: ["Secretary of State", "County Clerk", "Approved vendors or manufacturers", "Their employer"], a: 2 },
  { id: 63, q: "When a subscribing witness brings a document the action is called:", o: ["Acknowledgment", "Protest", "Jurat", "Proof of Execution"], a: 3 },
  { id: 64, q: "If a principal cannot appear, the document may be brought to the notary by:", o: ["Any peace officer", "An agent for the principal", "A spouse", "One subscribing witness"], a: 3 },
  { id: 65, q: "A subscribing witness is placed under oath and asked:", o: ["Did you sign as a witness?", "Did the signer acknowledge their signing?", "Did the signer ask you to get the document notarized?", "All of the above"], a: 3 },
  { id: 66, q: "An embossed seal impression:", o: ["Is always required by Notary Law", "Can never be used", "Is acceptable but not required", "Is only for senior notaries"], a: 2 },
  { id: 67, q: "Which of the following lists are all Notary Actions:", o: ["Acknowledgment, Jurat, Copy Certification, Oath, Deposition", "Jurat, Affirmation, Protest, Power of Attorney, Loan Document Signing", "Proof of Execution, Protest, Affidavit, Jurat", "Proof of Execution, Jurat, Oath of Office, Acknowledgment"], a: 3 },
  { id: 68, q: "Credible witnesses:", o: ["Are never placed under oath", "Must not have a financial interest in the document", "Must always know the notary", "All of the above"], a: 1 },
  { id: 69, q: "If you resign a position with your employer:", o: ["You must resign your commission", "Leave all journals with the employer for the new notary", "You take the exam again", "Notify the Secretary of State of any business address change"], a: 3 },
  { id: 70, q: "A Military Notary:", o: ["Is in trouble", "Charges no fees", "Can only charge senior officers", "None of the above"], a: 1 },
  { id: 71, q: "A person who is not commissioned and holds herself out as a notary is:", o: ["Guilty of a felony", "Legal", "Guilty of an infraction", "Guilty of a misdemeanor"], a: 3 },
  { id: 72, q: "An employer of a Notary can:", o: ["Copy Journal entries of business generated documents in front of the notary", "Inspect and retain a sequential journal at any time", "Enter necessary corrections to journal", "Appoint another employee to use the journal when the notary is absent"], a: 0 },
  { id: 73, q: "A notary must respond to a request for a transaction within ____days.", o: ["One", "Two", "Thirty", "Fifteen"], a: 3 },
  { id: 74, q: "The notary or security bond protects the:", o: ["Notary", "Public", "Employer", "State"], a: 1 },
  { id: 75, q: "The only documents that do not require a seal are:", o: ["Subdivision maps", "Veterans certificate", "Circulator's affidavit", "Change of venue"], a: 0 },
  { id: 76, q: "The county named in the Venue is where:", o: ["The signer personally appeared", "The notary's business is located", "Where the signer lives", "None of the above"], a: 0 },
  { id: 77, q: "If a person has no right thumb and a thumbprint is needed:", o: ["Use any finger", "Make a note of this problem", "You use the left thumb", "All of the above"], a: 3 },
  { id: 78, q: "If asked to notarize an incomplete document, a notary should:", o: ["Make a note in the journal", "Take a thumbprint", "Charge $10 more", "Refuse"], a: 3 },
  { id: 79, q: "A Notary seal must:", o: ["Be photographically reproducible and contain an expiration date", "Contain the state seal and the words notary public", "Have a serrated or milled edge border", "All of the above"], a: 3 },
  { id: 80, q: "The most frequently completed form is:", o: ["The acknowledgment", "Jurat", "Confidential marriage license", "Protest"], a: 0 },
  { id: 81, q: "Linda Martinez, a law student, is starting a business as an immigration consultant. She may not advertise:", o: ["That she is a notary public", "Her fee", "Her office hours", "None of the above"], a: 0 },
  { id: 82, q: "Which items must always be put in the journal:", o: ["Date, time, type of document, fees", "Date, type of document, fees, address of signer", "Fees, time, document date, name of signer", "Date, time, fees, thumbprint"], a: 0 },
  { id: 83, q: "Some of the elements of a seal are:", o: ["State seal and notary's name", "Expiration date of commission and county where oath is on file", "Sequential ID number of manufacturer and notary's sequential commission number", "All of the above"], a: 3 },
  { id: 84, q: "A notary may not advertise", o: ["Fees to be charged", "In Spanish", "The Spanish terms notario publico or notario", "On a desk plaque"], a: 2 },
  { id: 85, q: "The main purpose of a credible identifying witness is to:", o: ["Substitute for a signer", "Watch the signer sign the document", "Prove that a person signed a document", "Identify a signer"], a: 3 },
  { id: 86, q: "Why are two witnesses for a signature by mark necessary?", o: ["To view the making or the acknowledging of the mark", "To identify the signer", "To sign the journal", "To sign for a disabled signer"], a: 0 },
  { id: 87, q: "You are notarizing a document for a personal friend. Which of the following must be included in your journal?", o: ["Signer's driver's license number", "Type of Document", "Notary fee", "All of the above"], a: 3 },
  { id: 88, q: "A written request for a photocopy of a journal entry must contain:", o: ["Type of notarization, type of document and names of parties", "Type of document, month and year of notarization, and parties' signatures", "Type of notarization, month and year of notarization and names of parties", "Type of document, month and year of notarization and names of parties"], a: 3 },
  { id: 89, q: "A right thumbprint is not required in the Notary journal for a:", o: ["Deed of reconveyance", "Grant deed", "Warranty deed", "Deed of trust"], a: 0 },
  { id: 90, q: "If a private employer and an employee enter into an agreement:", o: ["Fees must go to the employee", "No fees can be collected", "The notary must pay for the bond", "Notary actions can be limited to business transactions"], a: 3 },
  { id: 91, q: "An expired California Driver's License was issued 52 months before presentation to you:", o: ["It is acceptable as identification", "Expired licenses are not valid", "Signer must use a credible witness", "A subscribing witness could be used"], a: 0 },
  { id: 92, q: "Notaries may not certify a copy of a:", o: ["Journal entry requested by the Secretary of State", "Durable power of attorney for health care document", "Journal entry requested by a member of the public", "Limited power of attorney document"], a: 2 },
  { id: 93, q: "When a Notary changes a business address to a new county within California:", o: ["The Notary must notify the Secretary of State of the address change", "The Notary must file a new oath of office and amendment to the Notary's bond in the new county before notarizing documents in the new county", "The Notary must change the name of the county in the Notary's seal", "All of the above"], a: 0 },
  { id: 94, q: "A proof of execution may be performed on a:", o: ["Deed of reconveyance", "Quitclaim deed", "Security agreement", "Deed of trust"], a: 0 },
  { id: 95, q: "A notary who does not deliver papers to a county clerk after they allow a commission to expire is:", o: ["Guilty of a felony", "Guilty of a misdemeanor", "Guilty of an infraction", "None of the above"], a: 1 },
  { id: 96, q: "A certificate reads: Subscribed & Sworn to before me on August 5, 2007 by ________. Whose name goes on the blank?", o: ["Notary", "Signer", "Credible Witness", "Secretary of State"], a: 1 },
  { id: 97, q: "You are not automatically disqualified from doing a notarization when you are a:", o: ["Lessor", "Vendee", "Real Estate Agent", "Grantor"], a: 2 },
  { id: 98, q: "By contract an employee and employer can:", o: ["Charge $20 for a one person Jurat", "Notarize outside of California", "Eliminate their journal", "Limit services solely to their business"], a: 3 },
  { id: 99, q: "By using the term notario publico in an advertisement, the Notary's commission could be:", o: ["Suspended for a period of not less than six months or revoked immediately", "Suspended for a period of not less than six months and revoked on the second offense", "Suspended for a period of not less than one year and revoked on the second offense", "None of the above"], a: 2 },
  { id: 100, q: "A Notary may not charge a fee for notarization on:", o: ["A power of attorney", "A circulator's affidavit", "A quitclaim deed", "An affidavit of support"], a: 1 },
  { id: 101, q: "A Notary may use his or her commission:", o: ["To endorse a product", "To notarize for veterans", "To advise clients on immigration matters", "Both a and c"], a: 1 },
  { id: 102, q: "A Notary who engages in the unauthorized practice of law may face:", o: ["Commission denial", "Commission revocation", "Commission suspension", "All of the above"], a: 3 },
  { id: 103, q: "When can your notary commission be suspended and/or revoked?", o: ["Not paying child support", "Charging $10 for a set of immigration papers in addition to normal notarization fees", "Charging a friend less than the general public", "Entering the amount charged in your journal"], a: 0 },
  { id: 104, q: "When a notary is employed by a city, county or state agency, fees collected for non-agency related notarization are:", o: ["Kept by the Notary", "Turned over to a supervisor", "Remitted by the Notary Public to the employing agency", "Always free"], a: 2 },
  { id: 105, q: "It is allowable for a notary to notarize for a family member when acting as a:", o: ["Grantor", "Trustee", "Lessor", "Employee"], a: 3 },
  { id: 106, q: "A notary can notarize documents to be filed in another State but:", o: ["Must use California form", "Can't certify signer holds a particular capacity", "Can't charge any fees", "Only jurats"], a: 1 },
  { id: 107, q: "An oath to a witness:", o: ["Always refers to God", "Can use phrase 'under penalty of perjury'", "Never refers to a Superior Being", "Has only one recommended question"], a: 1 },
  { id: 108, q: "If your employer, John Smith, asks to see your journal, which you use in business, to see who is giving him the most business, you should:", o: ["Let him look at your journal", "Refuse to let him look at the journal", "Let him see only the items pertaining to his business", "Remind him it is your journal and he may not look at it"], a: 2 },
  { id: 109, q: "In the case of the death of a notary public, the personal representative of the deceased shall:", o: ["Promptly notify the Secretary of State and return journal to the Secretary of State", "Promptly notify the Secretary of State and return seal and journal to the State", "Promptly notify the County where the oath and bond are recorded", "Promptly notify the Secretary of State and send their papers and records to the county where their oath is recorded"], a: 3 },
  { id: 110, q: "No fees may be charged for verifying:", o: ["A jurat", "Nomination document or circulator's affidavit", "Any acknowledgments", "Any protests"], a: 1 },
  { id: 111, q: "When performing a signature by mark notarization:", o: ["The signer must make his or her mark in the Notary's journal", "The signer does not have to be identified", "The notary must make the mark in his or her journal", "The notary must sign the person's name near his or her mark on the signature line"], a: 0 },
  { id: 112, q: "A Notary Public can notarize a signature on a document that:", o: ["They signed as a principal", "In which they have a direct financial interest", "Is incomplete", "Is in a foreign language"], a: 3 },
  { id: 113, q: "Which of the following must be included in a Journal:", o: ["Date of document", "Address of signer", "Character of every document", "Thumbprint of a trustee deed's signer"], a: 2 },
  { id: 114, q: "If a credible witness personally knows the signer and the notary:", o: ["Only one witness is needed", "Two witnesses are needed", "Three witnesses are needed", "None of the above"], a: 0 },
  { id: 115, q: "When the last day for filing an instrument or other document with a state agency falls upon a Saturday or holiday, such act may be performed:", o: ["Within one week", "Within two weeks", "Within thirty days", "Upon the next business day"], a: 3 },
  { id: 116, q: "Notaries need not record in their journals:", o: ["The date and time of notarization", "The fees charged for notarial services", "Type of document notarized", "The signer's address"], a: 3 },
  { id: 117, q: "When the venue of the Notary's certificate has been filled in beforehand with an incorrect state and county, the Notary must:", o: ["Attach a loose certificate with a correct venue", "Reject the document", "Not tamper with words that may have been filled in by an attorney", "Line through the inapplicable words, writing in the correct state and county"], a: 3 },
  { id: 118, q: "Any person who coerces a notary to perform improperly is guilty of:", o: ["A Felony", "An Infraction", "Nothing", "Misdemeanor"], a: 3 },
  { id: 119, q: "Effective July 1, 2005 all appointed persons must complete:", o: ["Six hours of study", "Three hours of study", "Forty-five hours of study", "A 60 question exam"], a: 0 },
  { id: 120, q: "The main purpose of an acknowledgment is to:", o: ["Authenticate signatures", "Establish mental competence", "Require personal appearance", "Both a and c"], a: 3 },
  { id: 121, q: "When notarizing a document containing an acknowledgment, the Notary:", o: ["Must see the document signer sign before them", "May accept a document that has already been signed", "Must administer an oath", "Must take a copy of the acknowledgment"], a: 1 },
  { id: 122, q: "To communicate with the Secretary of State about a change in address:", o: ["A Notary must communicate the change when it is a business address", "A Notary must communicate the change when it is a residence address", "By certified mail within 30 days", "All of the above"], a: 3 },
  { id: 123, q: "When is an oath involved with an acknowledgment:", o: ["Every time", "When the signer would like to swear that the contents of the document are true", "When the signer utilizes a credible witness as ID", "An oath is never used in an acknowledgment"], a: 2 },
  { id: 124, q: "One main purpose of a Jurat is to:", o: ["Not identify the signer", "Copy certify a form", "Make sure the signer signs in front of the Notary", "Gain evidence to insure truthfulness"], a: 2 },
  { id: 125, q: "To establish proper ID the Notary must accept which of the following from the principal:", o: ["Two credible witnesses with ID's who personally know the principal", "Credible witness personally known by Notary and principal with proper ID", "One proper ID – current or issued in the last five years", "All of the above"], a: 3 },
  { id: 126, q: "Exceptions to personal appearance by the principal are:", o: ["There are none", "Credible witness", "Photo Business Card", "Subscribing Witness"], a: 3 },
  { id: 127, q: "A foreign passport must have one additional item:", o: ["Stamp from U.S. Immigration Agency", "Address of signer", "Phone number of Issuing County", "Thumbprint"], a: 0 },
  { id: 128, q: "To meet the 30 calendar day filing limit of the oath with the county you must:", o: ["Get them postmarked by 30 days", "Keep them until you can hand deliver them", "Allow for any form of delay", "Pay a fee if late"], a: 2 },
  { id: 129, q: "A judgment is lodged against a Notary for $22,000 and the bonding company pays $15,000 to the client. The notary is liable for:", o: ["$7,000", "$22,000", "$15,000", "$0"], a: 1 },
  { id: 130, q: "The key wording of an acknowledgement is:", o: ["Subscribed and sworn to", "I swear the document is true", "Personally appeared", "Protest the payment"], a: 2 },
  { id: 131, q: "A subscribing witness can be identified by:", o: ["Their current U.S. Passport", "One credible witness known to the subscribing witness and the notary who has ID", "Two credible witnesses with proper ID cards", "A principal who knows them personally"], a: 1 },
  { id: 132, q: "The true statement below about qualifications is, you must be:", o: ["Able to read Spanish", "A U.S. Citizen", "18 years of age", "Resident of California"], a: 3 },
  { id: 133, q: "It is never acceptable to affix a notary seal and signature to a document without:", o: ["The notarial wording", "Being paid", "Giving an oath", "Seeing the person sign the document"], a: 0 },
  { id: 134, q: "If a notary is unable to communicate with a customer the notary:", o: ["Should use an interpreter", "Refer them to someone who speaks their language", "Report them to Immigration authorities", "Should notarize any regular documents"], a: 1 },
  { id: 135, q: "In foreign language advertising regulations there are strict rules but the one exception is:", o: ["A business card in the foreign language", "A single desk plaque", "An 8 ½\" x 11\" brochure", "Yellow pages advertising"], a: 1 },
  { id: 136, q: "When a public agency pays an employee's expenses, the fees:", o: ["Shall be remitted to the agency", "Are distributed per an employee-agency agreement", "Are never collected", "Go to the notary"], a: 0 },
  { id: 137, q: "When a check has not been honored for payment, the Secretary of State shall give a written notice. If no correction is done a second notice of cancellation shall be effective when:", o: ["90 days", "30 days", "20 days", "10 days"], a: 2 },
  { id: 138, q: "Which company has extremely high Notary passing rates?", o: ["Duane Gomer Seminars", "Duane Gomer Seminars", "Duane Gomer Seminars", "Any of the above"], a: 3 },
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
    // Random 45-question set (like the actual CA notary exam)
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
    const topicQuestions = QUESTIONS.filter(q => topic.questionIds.includes(q.id));
    setQuizQuestions(shuffleArray(topicQuestions));
    setQuizTitle(topic.title);
    setCurrentScreen('quiz');
  };

  const finishQuiz = async (correct, total, missed, answeredCorrectlyIds = []) => {
    await markStudied();
    const newCorrect = correctAnswers + correct;
    const newAnswered = answeredQuestions + total;
    const newTests = totalTests + (total > 1 ? 1 : 0);
    const newMastery = Math.round((newCorrect / 138) * 100);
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
                <Text style={styles.topicCardCount}>{topic.questionIds.length} questions</Text>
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

        <Text style={styles.sectionTitle}> CA Notary Exam Modes</Text>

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
            <Text style={styles.promoTitle}>Pass your CA Notary Exam</Text>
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
          Unlock all 138 questions to maximize your exam readiness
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
  // Gauge percentages: outer=tests(max 20), middle=correct(max 138), inner=answered(max 138)
  const outerPct = Math.min(Math.round((totalTests / 20) * 100), 100);
  const middlePct = Math.min(Math.round((correctAnswers / 138) * 100), 100);
  const innerPct = Math.min(Math.round((answeredQuestions / 138) * 100), 100);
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
            <Text style={styles.promoTitle}>Pass your CA Notary Exam</Text>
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
        <Text style={styles.settingsValue}>🇺🇸 United States, California</Text>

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
            <Text style={styles.settingsRowValue}>🇺🇸 CA, USA</Text>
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
  const questionCount = topic.questionIds.length;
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
            <Text style={styles.topicPromoTitle}>Pass your CA Notary exam</Text>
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
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tryMeText: {
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
    color: COLORS.textDark,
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
