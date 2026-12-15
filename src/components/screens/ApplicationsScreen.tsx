import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
} from 'react-native';
import {
  Ionicons,
  Feather,
  MaterialCommunityIcons,
  FontAwesome5,
} from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { LoanApplication } from '../../types';
import { BankLogo } from '../common/BankLogo';
import { LoanIcon } from '../common/LoanIcon';

interface ApplicationsScreenProps {
  applications: LoanApplication[];
  onSelectApplication: (app: LoanApplication) => void;
  onApplyNew: () => void;
  onTopUpLoan?: (app?: LoanApplication) => void;
  onUploadDocForApp?: (app: LoanApplication, docName: string) => void;
  onOpenCall?: (phone: string) => void;
  onOpenWhatsApp?: (phone: string, text?: string) => void;
}

type TabType = 'all' | 'in_progress' | 'disbursed' | 'top_up' | 'rejected';

interface StepMilestone {
  key: string;
  label: string;
}

const MILESTONES: StepMilestone[] = [
  { key: 'sent', label: '1. Sent' },
  { key: 'received', label: '2. Enquiry\nReceived' },
  { key: 'verification', label: '3. Document\nVerification' },
  { key: 'approval', label: '4. Bank\nApproval' },
  { key: 'disbursed', label: '5. Disbursed' },
];

const TOP_UP_MILESTONES = [
  { key: 'request_received', label: 'Request\nReceived' },
  { key: 'eligibility_check', label: 'Eligibility\nCheck' },
  { key: 'lender_assessment', label: 'Lender\nAssessment' },
  { key: 'approval_disbursement', label: 'Approval\n& Disbursement' },
];

export const ApplicationsScreen: React.FC<ApplicationsScreenProps> = ({
  applications,
  onSelectApplication,
  onApplyNew,
  onTopUpLoan,
  onOpenCall,
  onOpenWhatsApp,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('in_progress');

  // Categorize applications
  const inProgressList = applications.filter(
    (app) =>
      !app.isTopUp &&
      (app.status === 'Processing' ||
        app.status === 'Documents Pending' ||
        app.status === 'Application Submitted' ||
        app.status === 'Enquiry Received' ||
        app.status === 'Application Sent')
  );

  const formatDateDDMMYYYY = (raw?: string | null, fallback = 'Recently') => {
    if (!raw) return fallback;
    const str = String(raw).trim();
    if (!str) return fallback;
    const ddmmyyyy = str.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
    if (ddmmyyyy) return `${ddmmyyyy[1]}-${ddmmyyyy[2]}-${ddmmyyyy[3]}`;
    const yyyymmdd = str.match(/^(\d{4})[-/](\d{2})[-/](\d{2})/);
    if (yyyymmdd) return `${yyyymmdd[3]}-${yyyymmdd[2]}-${yyyymmdd[1]}`;
    const monthNames: Record<string, string> = {
      jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
      jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
    };
    const alphaMatch = str.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})/);
    if (alphaMatch) {
      const mm = monthNames[alphaMatch[2].slice(0, 3).toLowerCase()];
      if (mm) return `${alphaMatch[1].padStart(2, '0')}-${mm}-${alphaMatch[3]}`;
    }
    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime())) {
      const dd = String(parsed.getDate()).padStart(2, '0');
      const mm = String(parsed.getMonth() + 1).padStart(2, '0');
      const yyyy = parsed.getFullYear();
      return `${dd}-${mm}-${yyyy}`;
    }
    return str;
  };

  const disbursedList = applications.filter((app) => !app.isTopUp && app.status === 'Disbursed');
  const rejectedList = applications.filter((app) => app.status === 'Rejected');
  const topUpList = applications.filter((app) => app.isTopUp);
  const topUpCount = topUpList.length;

  const currentList =
    activeTab === 'all'
      ? applications
      : activeTab === 'in_progress'
        ? inProgressList
        : activeTab === 'disbursed'
          ? disbursedList
          : activeTab === 'top_up'
            ? topUpList
            : activeTab === 'rejected'
              ? rejectedList
              : [];

  const getStageIndex = (app: LoanApplication): number => {
    if (app.status === 'Disbursed') return 4;
    if (app.status === 'Approved') return 3;
    if (app.status === 'Processing') return 2;
    if (app.status === 'Documents Pending' || app.status === 'Application Submitted') return 2;
    if (app.status === 'Enquiry Received') return 1;
    return 0; // Sent
  };

  const formatAmountINR = (num: number): string => {
    return '₹' + num.toLocaleString('en-IN');
  };

  // Check if a loan is eligible to reapply based on its reapplyDate
  const checkIsReapplyEligible = (reapplyDateStr?: string): boolean => {
    if (!reapplyDateStr) return true;
    try {
      const parsedDate = new Date(reapplyDateStr);
      if (isNaN(parsedDate.getTime())) return true;
      const today = new Date();
      // Eligible if today is on or after the specified reapply date
      return today.getTime() >= parsedDate.getTime();
    } catch {
      return true;
    }
  };

  const handleCallRM = (phone: string) => {
    if (onOpenCall) {
      onOpenCall(phone);
    } else {
      Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`);
    }
  };

  const handleWhatsAppRM = (phone: string, name: string, appId: string) => {
    const text = `Hello ${name}, I am following up on my loan application (${appId}).`;
    if (onOpenWhatsApp) {
      onOpenWhatsApp(phone, text);
    } else {
      const cleanPhone = phone.replace(/[^0-9]/g, '');
      Linking.openURL(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`);
    }
  };

  return (
    <View style={styles.screenWrapper}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header Card Title with File-Check Badge */}
        <View style={styles.headerTitleRow}>
          <View style={styles.headerIconBox}>
            <View style={styles.headerIconLineTop} />
            <View style={styles.headerIconLineMid} />
            <View style={styles.headerIconLineBot} />
            <View style={styles.headerIconPenTip} />
          </View>
          <Text style={styles.headerTitleText}>My Loans</Text>
        </View>

        {/* 4 Segmented Tabs in a Single Row (No Horizontal Scroll) */}
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
          {/* 1. All Loans (Navy Dark) */}
          <TouchableOpacity
            style={[
              styles.tabCard,
              activeTab === 'all'
                ? styles.tabCardAllActive
                : styles.tabCardAllDefault,
            ]}
            onPress={() => setActiveTab('all')}
            activeOpacity={0.85}
          >
            <View style={styles.tabIconRow}>
              <MaterialCommunityIcons
                name="format-list-bulleted-square"
                size={18}
                color={activeTab === 'all' ? '#ffffff' : '#002e75'}
              />
            </View>
            <Text
              style={[
                styles.tabCardText,
                activeTab === 'all'
                  ? styles.tabCardTextActive
                  : styles.tabCardTextAll,
              ]}
              numberOfLines={1}
            >
              All Loans ({applications.length})
            </Text>
          </TouchableOpacity>

          {/* 2. In Progress (Light Blue / Cyan Tint) */}
          <TouchableOpacity
            style={[
              styles.tabCard,
              activeTab === 'in_progress'
                ? styles.tabCardInProgressActive
                : styles.tabCardInProgressDefault,
            ]}
            onPress={() => setActiveTab('in_progress')}
            activeOpacity={0.85}
          >
            <View style={styles.tabIconRow}>
              <MaterialCommunityIcons
                name="timer-sand"
                size={18}
                color={activeTab === 'in_progress' ? '#ffffff' : '#0284c7'}
              />
            </View>
            <Text
              style={[
                styles.tabCardText,
                activeTab === 'in_progress'
                  ? styles.tabCardTextActive
                  : styles.tabCardTextInProgress,
              ]}
              numberOfLines={1}
            >
              In Progress ({inProgressList.length})
            </Text>
          </TouchableOpacity>

          {/* 3. Disbursed (Glossy Vibrant Green) */}
          <TouchableOpacity
            style={[
              styles.tabCard,
              activeTab === 'disbursed'
                ? styles.tabCardDisbursedActive
                : styles.tabCardDisbursedDefault,
            ]}
            onPress={() => setActiveTab('disbursed')}
            activeOpacity={0.85}
          >
            <View style={styles.tabIconRow}>
              <Ionicons
                name="checkmark-circle-outline"
                size={18}
                color={activeTab === 'disbursed' ? '#ffffff' : '#16a34a'}
              />
            </View>
            <Text
              style={[
                styles.tabCardText,
                activeTab === 'disbursed'
                  ? styles.tabCardTextActive
                  : styles.tabCardTextDisbursed,
              ]}
              numberOfLines={1}
            >
              Disbursed ({disbursedList.length})
            </Text>
          </TouchableOpacity>

          {/* 5. Rejected (Vibrant Glossy Red with Golden Glow active state) */}
          <TouchableOpacity
            style={[
              styles.tabCard,
              activeTab === 'rejected'
                ? styles.tabCardRejectedActive
                : styles.tabCardRejectedDefault,
            ]}
            onPress={() => setActiveTab('rejected')}
            activeOpacity={0.85}
          >
            <View style={styles.tabIconRow}>
              <Ionicons
                name="close-circle-outline"
                size={18}
                color={activeTab === 'rejected' ? '#ffffff' : '#dc2626'}
              />
            </View>
            <Text
              style={[
                styles.tabCardText,
                activeTab === 'rejected'
                  ? styles.tabCardTextActive
                  : styles.tabCardTextRejected,
              ]}
              numberOfLines={1}
            >
              Rejected ({rejectedList.length})
            </Text>
          </TouchableOpacity>
        </View>

      {(() => {
        const listToShow =
          activeTab === 'disbursed'
            ? disbursedList
            : activeTab === 'rejected'
            ? rejectedList
            : inProgressList;

        if (listToShow.length === 0) {
          return (
            <View style={{ alignItems: 'center', padding: 28, backgroundColor: '#ffffff', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0' }}>
              <Ionicons name="folder-open-outline" size={40} color="#94a3b8" />
              <Text style={styles.emptyTitle}>No Loans Found</Text>
              <Text style={styles.emptySubtitle}>
                No {activeTab === 'disbursed' ? 'disbursed' : activeTab === 'rejected' ? 'rejected' : 'in-progress'} loan applications yet.
              </Text>
            </View>
          );
        }

        const columns =
          activeTab === 'disbursed'
            ? [
                { key: 'sNo', label: 'S/N', width: 44 },
                { key: 'disbDate', label: 'Disb. Date', width: 96 },
                { key: 'bankName', label: 'Bank Name', width: 120 },
                { key: 'loanType', label: 'Loan Type', width: 120 },
                { key: 'loanId', label: 'Loan ID', width: 110 },
                { key: 'loanAmt', label: 'Loan Amount', width: 105 },
                { key: 'tenure', label: 'Tenure', width: 85 },
                { key: 'emiStart', label: 'EMI Start Date', width: 105 },
                { key: 'emiEnd', label: 'EMI End Date', width: 105 },
                { key: 'topUpDate', label: 'Loan TopUp Date', width: 115 },
                { key: 'exec', label: 'Loan Executive Name & Number', width: 185 },
              ]
            : activeTab === 'rejected'
            ? [
                { key: 'sNo', label: 'S/N', width: 44 },
                { key: 'rejDate', label: 'Rejected Date', width: 100 },
                { key: 'bankName', label: 'Bank Name', width: 120 },
                { key: 'loanType', label: 'Loan Type', width: 120 },
                { key: 'loanId', label: 'Loan ID', width: 110 },
                { key: 'loanAmt', label: 'Loan Amount', width: 105 },
                { key: 'rejReason', label: 'Rejected Reason', width: 145 },
                { key: 'reLoginRemark', label: 'ReLogin Remark', width: 140 },
                { key: 'reLoginDate', label: 'ReLogin Date', width: 105 },
                { key: 'exec', label: 'Loan Executive Name & Number', width: 185 },
              ]
            : [
                { key: 'sNo', label: 'S/N', width: 44 },
                { key: 'loginDate', label: 'Login Date', width: 96 },
                { key: 'loanType', label: 'Loan Type', width: 120 },
                { key: 'appliedAmt', label: 'Applied Loan Amt', width: 115 },
                { key: 'bankName', label: 'Bank Name', width: 120 },
                { key: 'appId', label: 'App. ID', width: 110 },
                { key: 'loginStatus', label: 'Login Status', width: 110 },
                { key: 'remark', label: 'Remark', width: 145 },
                { key: 'exec', label: 'Loan Executive Name & Number', width: 185 },
              ];

        const headerBg =
          activeTab === 'disbursed'
            ? '#16a34a'
            : activeTab === 'rejected'
            ? '#dc2626'
            : '#075665';

        return (
          <View
            style={{
              backgroundColor: '#ffffff',
              borderRadius: 12,
              borderWidth: 1,
              borderColor: '#cbd5e1',
              overflow: 'hidden',
              marginBottom: 12,
            }}
          >
            <ScrollView horizontal showsHorizontalScrollIndicator={true}>
              <View>
                {/* Table Header */}
                <View style={{ flexDirection: 'row', backgroundColor: headerBg }}>
                  {columns.map((col, idx) => (
                    <View
                      key={col.key}
                      style={{
                        width: col.width,
                        paddingVertical: 10,
                        paddingHorizontal: 8,
                        borderRightWidth: idx < columns.length - 1 ? 1 : 0,
                        borderRightColor: 'rgba(255,255,255,0.25)',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#ffffff' }}>
                        {col.label}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Table Rows */}
                {listToShow.map((app, rowIdx) => {
                  const execName = app.assignedManager?.name || 'Loan Point Executive';
                  const execPhone = app.assignedManager?.phone || '+91 95455 55999';
                  const cleanRemark =
                    app.remarks?.trim() && !app.remarks.trim().toLowerCase().startsWith('online portal enquiry')
                      ? app.remarks.trim()
                      : '-';

                  const cells: string[] =
                    activeTab === 'disbursed'
                      ? [
                          String(rowIdx + 1),
                          formatDateDDMMYYYY(app.disbursementDate || app.statusUpdatedDate, 'Recently'),
                          app.bankName || 'Partner Bank',
                          app.loanTypeName || 'Loan',
                          app.id,
                          `₹${(app.requestedAmount || 0).toLocaleString('en-IN')}`,
                          `${app.tenureMonths || 36} Months`,
                          formatDateDDMMYYYY(app.emiStartDate, 'Next Month'),
                          formatDateDDMMYYYY(app.emiEndDate, 'As per Tenure'),
                          formatDateDDMMYYYY(app.topUpEligibleDate, 'Eligible after 12 EMIs'),
                          `${execName} (${execPhone})`,
                        ]
                      : activeTab === 'rejected'
                      ? [
                          String(rowIdx + 1),
                          formatDateDDMMYYYY(app.statusUpdatedDate, 'Recently'),
                          app.bankName || 'Partner Bank',
                          app.loanTypeName || 'Loan',
                          app.id,
                          `₹${(app.requestedAmount || 0).toLocaleString('en-IN')}`,
                          app.remarks?.trim() || '-',
                          app.nextAction?.trim() || '-',
                          formatDateDDMMYYYY((app as any).reLoginDate, 'After 90 Days'),
                          `${execName} (${execPhone})`,
                        ]
                      : [
                          String(rowIdx + 1),
                          formatDateDDMMYYYY(app.submissionDate, 'Recently'),
                          app.loanTypeName || 'Loan',
                          `₹${(app.requestedAmount || 0).toLocaleString('en-IN')}`,
                          app.bankName || 'Under Review',
                          app.id,
                          app.status,
                          cleanRemark,
                          `${execName} (${execPhone})`,
                        ];

                  return (
                    <TouchableOpacity
                      key={app.id}
                      onPress={() => onSelectApplication(app)}
                      activeOpacity={0.75}
                      style={{
                        flexDirection: 'row',
                        backgroundColor: rowIdx % 2 === 0 ? '#ffffff' : '#f8fafc',
                        borderTopWidth: 1,
                        borderTopColor: '#cbd5e1',
                      }}
                    >
                      {columns.map((col, colIdx) => (
                        <View
                          key={`${app.id}-${col.key}`}
                          style={{
                            width: col.width,
                            paddingVertical: 9,
                            paddingHorizontal: 8,
                            borderRightWidth: colIdx < columns.length - 1 ? 1 : 0,
                            borderRightColor: '#e2e8f0',
                            justifyContent: 'center',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: col.key === 'loginStatus' || col.key === 'loanId' || col.key === 'appId' ? '800' : '600',
                              color: col.key === 'loginStatus' ? '#075665' : '#0f172a',
                            }}
                            numberOfLines={2}
                          >
                            {cells[colIdx]}
                          </Text>
                        </View>
                      ))}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        );
      })()}

      </ScrollView>

      {/* Bottom Floating Actions Container */}
      <View style={styles.bottomBarContainer}>
        {activeTab === 'top_up' ? (
          <TouchableOpacity
            style={styles.requestLoanTopUpBtn}
            onPress={() => {
              if (onTopUpLoan) onTopUpLoan();
            }}
            activeOpacity={0.88}
          >
            <View style={styles.requestPlusCircle}>
              <Ionicons name="add" size={20} color="#002e75" />
            </View>
            <Text style={styles.requestLoanTopUpBtnText}>Request Loan Top Up</Text>
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity
              style={styles.applyNewLoanBtn}
              onPress={onApplyNew}
              activeOpacity={0.88}
            >
              <View style={styles.applyPlusCircle}>
                <Ionicons name="add" size={18} color="#002e75" />
              </View>
              <Text style={styles.applyNewLoanBtnText}>Apply for New Loan</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.topUpLoanBtn}
              onPress={() => {
                if (onTopUpLoan) onTopUpLoan();
              }}
              activeOpacity={0.88}
            >
              <View style={styles.topUpCoinsIcon}>
                <MaterialCommunityIcons name="cash-plus" size={20} color="#d97706" />
              </View>
              <Text style={styles.topUpLoanBtnText}>Top Up My Loan</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
    marginTop: 4,
  },
  headerIconBox: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#ffd700',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    position: 'relative',
    shadowColor: '#d97706',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  headerIconLineTop: {
    width: 18,
    height: 2.5,
    backgroundColor: '#002e75',
    borderRadius: 1,
    marginBottom: 3,
  },
  headerIconLineMid: {
    width: 14,
    height: 2.5,
    backgroundColor: '#002e75',
    borderRadius: 1,
    marginBottom: 3,
    alignSelf: 'flex-start',
    marginLeft: 3,
  },
  headerIconLineBot: {
    width: 18,
    height: 2.5,
    backgroundColor: '#002e75',
    borderRadius: 1,
  },
  headerIconPenTip: {
    position: 'absolute',
    right: 5,
    top: 14,
    width: 4,
    height: 10,
    backgroundColor: '#002e75',
    borderRadius: 2,
  },
  headerTitleText: {
    fontSize: 26,
    fontWeight: '900',
    color: '#002e75',
    letterSpacing: -0.3,
  },
  tabsGridRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
    paddingRight: 10,
  },
  tabCard: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconRow: {
    marginBottom: 4,
  },
  tabCardText: {
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  tabCardTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },

  // All Loans Tab (Navy Dark Blue)
  tabCardAllDefault: {
    backgroundColor: '#f1f5f9',
    borderColor: '#cbd5e1',
  },
  tabCardAllActive: {
    backgroundColor: '#002e75',
    borderColor: '#38bdf8',
    borderWidth: 2,
    shadowColor: '#002e75',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 4,
  },
  tabCardTextAll: {
    color: '#002e75',
  },

  // In Progress Tab (Light Cyan)
  tabCardInProgressDefault: {
    backgroundColor: '#f0f9ff',
    borderColor: '#bae6fd',
  },
  tabCardInProgressActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0369a1',
  },
  tabCardTextInProgress: {
    color: '#0369a1',
  },

  // Disbursed Tab (Green)
  tabCardDisbursedDefault: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  tabCardDisbursedActive: {
    backgroundColor: '#16a34a',
    borderColor: '#eab308',
    borderWidth: 2,
    shadowColor: '#16a34a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 4,
  },
  tabCardTextDisbursed: {
    color: '#15803d',
  },

  // Top Up Tab (Warm Peach / Amber)
  tabCardTopUpDefault: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  tabCardTopUpActive: {
    backgroundColor: '#d97706',
    borderColor: '#ffffff',
    borderWidth: 2.5,
    shadowColor: '#d97706',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
    elevation: 5,
  },
  tabCardTextTopUp: {
    color: '#b45309',
  },

  // Rejected Tab (Glossy Vibrant Red with Gold/White Active Border)
  tabCardRejectedDefault: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  tabCardRejectedActive: {
    backgroundColor: '#dc2626',
    borderColor: '#eab308',
    borderWidth: 2,
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
    elevation: 5,
  },
  tabCardTextRejected: {
    color: '#dc2626',
  },

  // ---------------- REJECTED CARD STYLING (MATCHING EXACT USER REFERENCE IMAGE) ----------------
  rejectedCardWrapper: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#fca5a5',
    padding: 14,
    marginBottom: 16,
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  rejectedCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  rejectedIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  rejectedHomeBox: {
    backgroundColor: '#fee2e2',
  },
  rejectedBriefcaseBox: {
    backgroundColor: '#fee2e2',
  },
  rejectedTitleCol: {
    flex: 1,
  },
  rejectedTitleText: {
    fontSize: 17,
    fontWeight: '900',
    color: '#002e75',
    marginBottom: 2,
  },
  rejectedAppIdPill: {
    backgroundColor: '#e0f2fe',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  rejectedAppIdText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#004aad',
  },
  rejectedBankCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  rejectedBankSubLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 2,
  },
  rejectedBankBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iciciBrandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iciciBrandText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#002e75',
  },
  hdfcBrandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  hdfcBrandText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#002e75',
  },

  // Rejected Metrics Row
  rejectedMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fafbfc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginBottom: 12,
  },
  rejectedMetricItem: {
    flex: 1,
    paddingHorizontal: 4,
  },
  rejectedMetricLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  rejectedMetricLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748b',
  },
  rejectedMetricBoldValue: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a',
  },
  rejectedVerticalDivider: {
    width: 1,
    height: '80%',
    backgroundColor: '#e2e8f0',
  },
  rejectedStatusItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  rejectedRedPillSolid: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dc2626',
    borderRadius: 14,
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  rejectedRedPillSolidText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  rejectedOnDateText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 3,
  },

  // Rejection Reason Callout Banner
  rejectionReasonBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 10,
    gap: 8,
  },
  docCancelIconWrap: {
    position: 'relative',
    marginTop: 1,
  },
  miniRedCrossBadge: {
    position: 'absolute',
    bottom: -2,
    right: -4,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectionReasonContent: {
    flex: 1,
  },
  rejectionReasonTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#b91c1c',
    marginBottom: 2,
  },
  rejectionReasonText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#1f2937',
    lineHeight: 15,
  },

  // Next Step Row + Reapply Now Button
  nextStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f9ff',
    borderWidth: 1,
    borderColor: '#bae6fd',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  personIconCircleWrap: {
    marginRight: 8,
  },
  nextStepContent: {
    flex: 1,
  },
  nextStepTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#002e75',
    marginBottom: 2,
  },
  nextStepText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
    lineHeight: 14,
  },
  nextStepDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#94a3b8',
    marginHorizontal: 8,
  },
  reapplyNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    paddingVertical: 5,
    paddingHorizontal: 9,
    minWidth: 95,
    justifyContent: 'center',
  },
  reapplyBtnEnabled: {
    backgroundColor: '#fef08a',
    borderWidth: 1.2,
    borderColor: '#fde047',
    shadowColor: '#d97706',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  reapplyBtnDisabled: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1.2,
    borderColor: '#cbd5e1',
    opacity: 0.9,
  },
  reapplyNowBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  reapplyBtnTextEnabled: {
    color: '#002e75',
  },
  reapplyBtnTextDisabled: {
    color: '#64748b',
  },
  reapplyDateSubText: {
    fontSize: 9.5,
    fontWeight: '800',
    marginTop: -1,
  },
  reapplyDateSubTextEnabled: {
    color: '#15803d',
  },
  reapplyDateSubTextDisabled: {
    color: '#0f172a',
  },

  // Need Help Getting Approved? Card
  needHelpBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fffbeb',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#fde047',
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 16,
    gap: 10,
    shadowColor: '#d97706',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  needHelpIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  needHelpTextWrap: {
    flex: 1,
  },
  needHelpTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#002e75',
    marginBottom: 2,
  },
  needHelpSub: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#334155',
    lineHeight: 14,
  },
  contactRmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#003399',
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  contactRmBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#ffffff',
  },

  // ---------------- TOP UP CARD STYLING ----------------
  topUpCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#fde047',
    padding: 14,
    marginBottom: 16,
    shadowColor: '#d97706',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  topUpHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  topUpHomeIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#fef08a',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  topUpTitleCol: {
    flex: 1,
  },
  topUpTitleText: {
    fontSize: 17,
    fontWeight: '900',
    color: '#002e75',
    marginBottom: 2,
  },
  topUpAppIdPill: {
    backgroundColor: '#e0f2fe',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  topUpAppIdText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#004aad',
  },
  topUpRequestBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    borderWidth: 1.2,
    borderColor: '#fde68a',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 18,
  },
  topUpRequestBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#002e75',
  },
  topUpGrid: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginBottom: 14,
  },
  needMoreFundsCard: {
    backgroundColor: '#fffbeb',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#fde047',
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#d97706',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  needFundsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  needFundsTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#002e75',
  },
  needFundsSubtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
    textAlign: 'center',
  },

  // ---------------- DISBURSED CARD STYLING ----------------
  disbursedCard: {
    backgroundColor: '#f6fdf7',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#86efac',
    padding: 14,
    marginBottom: 20,
    shadowColor: '#16a34a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  disbursedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  disbursedHomeIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  disbursedTitleCol: {
    flex: 1,
  },
  disbursedTitleText: {
    fontSize: 17,
    fontWeight: '900',
    color: '#002e75',
    marginBottom: 2,
  },
  disbursedAppIdPill: {
    backgroundColor: '#e0f2fe',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  disbursedAppIdText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#004aad',
  },
  disbursedBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16a34a',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  disbursedBadgeText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#ffffff',
  },

  // Common Grid Table
  disbursedGrid: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginBottom: 12,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  gridCell: {
    flex: 1,
    paddingHorizontal: 8,
  },
  cellBorderRight: {
    borderRightWidth: 1,
    borderRightColor: '#e2e8f0',
  },
  gridHorizontalDivider: {
    height: 1,
    backgroundColor: '#e2e8f0',
    marginVertical: 4,
    marginHorizontal: 8,
  },
  cellHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  cellLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
  },
  cellBoldValue: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#0f172a',
  },

  bankValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  hdfcLogoBox: {
    width: 14,
    height: 14,
    position: 'relative',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#004aad',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hdfcSquareRed: {
    width: 6,
    height: 6,
    backgroundColor: '#dc2626',
  },
  hdfcBlueHBar: {
    position: 'absolute',
    width: 10,
    height: 2,
    backgroundColor: '#004aad',
  },
  hdfcBlueVBar: {
    position: 'absolute',
    height: 10,
    width: 2,
    backgroundColor: '#004aad',
  },
  moneyBagIconCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#f59e0b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moneyBagSymbol: {
    fontSize: 9,
    fontWeight: '900',
    color: '#d97706',
  },
  percentIconCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#f59e0b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentSymbol: {
    fontSize: 8.5,
    fontWeight: '900',
    color: '#d97706',
  },
  calendarCoinBox: {
    width: 16,
    height: 16,
    borderRadius: 3,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#f59e0b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarCoinSymbol: {
    fontSize: 9,
    fontWeight: '900',
    color: '#d97706',
  },

  rmPillContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f9ff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#bae6fd',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  rmNameSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1.2,
  },
  rmNameText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#002e75',
  },
  rmNameBold: {
    fontWeight: '800',
    color: '#002e75',
  },
  rmCallAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 4,
  },
  rmCallCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#16a34a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rmPhoneText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
  },
  rmVerticalDivider: {
    width: 1,
    height: 14,
    backgroundColor: '#94a3b8',
    marginHorizontal: 8,
  },
  rmWhatsappAction: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  rmWhatsappText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0f172a',
  },

  noMoreSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
  stampOuterContainer: {
    position: 'relative',
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  stampSunburstCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#4ade80',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#22c55e',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  stampRay: {
    position: 'absolute',
    width: 3,
    height: 8,
    backgroundColor: '#4ade80',
    borderRadius: 1.5,
  },
  rayLeft: {
    left: 2,
    top: 26,
    transform: [{ rotate: '-80deg' }],
  },
  rayTopLeft: {
    left: 8,
    top: 6,
    transform: [{ rotate: '-45deg' }],
  },
  rayTopRight: {
    right: 8,
    top: 6,
    transform: [{ rotate: '45deg' }],
  },
  rayRight: {
    right: 2,
    top: 26,
    transform: [{ rotate: '80deg' }],
  },
  noMoreTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#002e75',
    marginBottom: 4,
    textAlign: 'center',
  },
  noMoreSubtitle: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#64748b',
    textAlign: 'center',
  },

  // ---------------- IN PROGRESS / REJECTED CARD STYLING ----------------
  loanCardWrapper: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    overflow: 'hidden',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  loanIconSquare: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeIconBox: {
    backgroundColor: '#fef08a',
  },
  carIconBox: {
    backgroundColor: '#e0f2fe',
  },
  loanTitleCol: {
    flex: 1,
  },
  loanTitleText: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#002e75',
    marginBottom: 2,
  },
  appIdBadgePill: {
    backgroundColor: '#f1f5f9',
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  appIdText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  inProgressYellowPill: {
    backgroundColor: '#fef08a',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#fde047',
  },
  inProgressYellowPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#854d0e',
  },
  pendingReviewPill: {
    backgroundColor: '#fef3c7',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  pendingReviewPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#b45309',
  },
  rejectedRedPill: {
    backgroundColor: '#fee2e2',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#fca5a5',
  },
  rejectedRedPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#b91c1c',
  },
  disbursedGreenPill: {
    backgroundColor: '#dcfce7',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#86efac',
  },
  disbursedGreenPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803d',
  },
  infoThreeColsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fafbfc',
    borderWidth: 1,
    borderColor: '#f1f5f9',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginBottom: 16,
  },
  infoColItem: {
    flex: 1,
    paddingHorizontal: 4,
  },
  infoColItemRM: {
    flex: 1.15,
    paddingHorizontal: 4,
  },
  colVerticalDivider: {
    width: 1,
    height: '80%',
    backgroundColor: '#e2e8f0',
  },
  colHeaderMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  colHeaderLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748b',
  },
  iciciLogoBox: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bankNameText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
    flexShrink: 1,
  },
  loanAmountValue: {
    fontSize: 13,
    fontWeight: '900',
    color: '#002e75',
  },
  rmContactPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f0fdf4',
    paddingVertical: 2,
    paddingHorizontal: 4,
    borderRadius: 6,
  },
  rmPhoneCallCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#16a34a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: 6,
    paddingBottom: 12,
  },
  nodeItem: {
    alignItems: 'center',
    width: 62,
  },
  greenCheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#16a34a',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  yellowActiveRing: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#eab308',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  yellowActiveInnerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#eab308',
  },
  grayOutlineCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#94a3b8',
    backgroundColor: '#ffffff',
    marginBottom: 6,
  },
  connectorLine: {
    flex: 1,
    height: 3,
    marginTop: 10,
    marginHorizontal: -4,
  },
  connectorLineGreen: {
    backgroundColor: '#16a34a',
  },
  connectorLineGray: {
    backgroundColor: '#cbd5e1',
  },
  milestoneLabel: {
    fontSize: 10.5,
    textAlign: 'center',
    lineHeight: 13,
  },
  milestoneLabelDark: {
    fontWeight: '700',
    color: '#0f172a',
  },
  milestoneLabelGray: {
    fontWeight: '500',
    color: '#64748b',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
    paddingHorizontal: 20,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 10,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
  },

  // ---------------- BOTTOM BUTTONS ----------------
  bottomBarContainer: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 20 : 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 8,
  },
  requestLoanTopUpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#003399',
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: '#eab308',
    paddingVertical: 14,
    gap: 10,
    shadowColor: '#002e75',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 4,
  },
  requestPlusCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestLoanTopUpBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 0.2,
  },
  applyNewLoanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#003399',
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: '#eab308',
    paddingVertical: 13,
    gap: 8,
    shadowColor: '#002e75',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 4,
  },
  applyPlusCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyNewLoanBtnText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.2,
  },
  topUpLoanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fffbeb',
    borderWidth: 1.5,
    borderColor: '#f59e0b',
    borderRadius: 28,
    paddingVertical: 12,
    gap: 8,
    shadowColor: '#d97706',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  topUpCoinsIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  topUpLoanBtnText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#002e75',
    letterSpacing: 0.2,
  },

  /* Live Application Status Banner */
  appStatusLiveBanner: {
    marginTop: 10,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  appStatusLiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  appStatusLiveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2563eb',
  },
  appStatusLiveText: {
    fontSize: 12,
    color: '#0f172a',
  },
  appStatusLiveDate: {
    fontSize: 11,
    color: '#64748b',
    marginLeft: 'auto',
  },
  appRemarksBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 5,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  appRemarksText: {
    fontSize: 11.5,
    color: '#475569',
    flex: 1,
    lineHeight: 16,
  },
});
