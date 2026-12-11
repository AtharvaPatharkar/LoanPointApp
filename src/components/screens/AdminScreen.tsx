import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  Alert,
  Linking,
  ActivityIndicator,
  Image,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { apiRequest } from '../../services/apiClient';
import Svg, { Circle, Rect, G, Text as SvgText, Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  LoanApplication,
  ApplicationStatus,
  UserProfile,
  InsuranceApplication,
  InsuranceStatus,
  ReferralLead,
  ReferralStatus,
  DocumentItem,
} from '../../types';
import { loanService } from '../../services/loanService';
import { dbSyncService } from '../../services/dbSyncService';
import { notificationService } from '../../services/notificationService';
import { colors } from '../../theme/colors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface AdminScreenProps {
  currentUser: UserProfile | null;
  onLogout: () => void;
  onSwitchToCustomerView?: () => void;
  onOpenSettings?: () => void;
}

const ALL_STATUSES: ApplicationStatus[] = [
  'Application Sent',
  'Enquiry Received',
  'Documents Pending',
  'Application Submitted',
  'Processing',
  'Approved',
  'Disbursed',
  'Rejected',
];

const ALL_INSURANCE_STATUSES: InsuranceStatus[] = [
  'Request Received',
  'Quote Shared',
  'Inspection Scheduled',
  'Documents Verified',
  'Policy Issued',
  'Rejected',
];

const ALL_REFERRAL_STATUSES: ReferralStatus[] = [
  'Referral Submitted',
  'Login / Application',
  'Loan Approval',
  'Disbursed',
  'Rejected',
];

export const AdminScreen: React.FC<AdminScreenProps> = ({
  currentUser,
  onLogout,
  onSwitchToCustomerView,
  onOpenSettings,
}) => {
  // Main Module Tabs
  const [activeAdminTab, setActiveAdminTab] = useState<'loans' | 'insurance' | 'referrals' | 'users' | 'messages'>('loans');
  const [customerMessages, setCustomerMessages] = useState<any[]>(notificationService.getAdminInboxMessages());

  useEffect(() => {
    const unsub = notificationService.subscribe(() => {
      setCustomerMessages(notificationService.getAdminInboxMessages());
    });
    return unsub;
  }, []);

  // Datasets
  const [applications, setApplications] = useState<LoanApplication[]>([]);
  const [insuranceApps, setInsuranceApps] = useState<InsuranceApplication[]>([]);
  const [referralLeads, setReferralLeads] = useState<ReferralLead[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<UserProfile[]>([]);

  // Graphical Reports Toggle State
  const [showGraphicalReports, setShowGraphicalReports] = useState<boolean>(false);
  const [activeChartTab, setActiveChartTab] = useState<'status' | 'products' | 'growth' | 'kyc'>('status');
  const [showMenuDrawer, setShowMenuDrawer] = useState<boolean>(false);

  // Filtering & Search
  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const [selectedInsFilter, setSelectedInsFilter] = useState<string>('All');
  const [selectedRefFilter, setSelectedRefFilter] = useState<string>('All');
  const [selectedUserFilter, setSelectedUserFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoadingDb, setIsLoadingDb] = useState<boolean>(false);

  // Selected User Detail Modal State
  const [detailedUser, setDetailedUser] = useState<UserProfile | null>(null);
  const [activeUserDetailTab, setActiveUserDetailTab] = useState<'overview' | 'loans' | 'documents' | 'referrals'>('overview');

  // Create Customer Modal State
  const [showCreateCustomerModal, setShowCreateCustomerModal] = useState<boolean>(false);
  const [newCustName, setNewCustName] = useState<string>('');
  const [newCustMobile, setNewCustMobile] = useState<string>('');
  const [newCustEmail, setNewCustEmail] = useState<string>('');
  const [newCustCity, setNewCustCity] = useState<string>('');
  const [newCustEmployment, setNewCustEmployment] = useState<UserProfile['employmentType']>('Salaried');
  const [newCustIncome, setNewCustIncome] = useState<string>('');

  // Export Filter Modal State
  const [showExportFilterModal, setShowExportFilterModal] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<'csv' | 'xls'>('csv');
  const [exportDateMode, setExportDateMode] = useState<'all' | 'range'>('all');
  const [exportFromDate, setExportFromDate] = useState<string>('');
  const [exportToDate, setExportToDate] = useState<string>('');
  const [calendarTarget, setCalendarTarget] = useState<'from' | 'to' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(new Date());
  const [exportFilterError, setExportFilterError] = useState<string>('');
  const [newCustPan, setNewCustPan] = useState<string>('');
  const [newCustAadhaar, setNewCustAadhaar] = useState<string>('');
  const [newCustKyc, setNewCustKyc] = useState<boolean>(false);
  const [isCreatingCustomer, setIsCreatingCustomer] = useState<boolean>(false);
  const [createCustomerError, setCreateCustomerError] = useState<string | null>(null);

  // Delete Customer State
  const [isDeletingUser, setIsDeletingUser] = useState<boolean>(false);
  const [customerToDelete, setCustomerToDelete] = useState<UserProfile | null>(null);

  // Document Delete Input Modal State
  const [docToDelete, setDocToDelete] = useState<{ doc: DocumentItem; targetUser: UserProfile } | null>(null);
  const [docDeleteReason, setDocDeleteReason] = useState<string>('Uploaded document is blurry or unreadable. Please re-upload a clear copy.');
  const [isDeletingDoc, setIsDeletingDoc] = useState<boolean>(false);

  // Edit User State (All Profile Parameters)
  const [isEditingUser, setIsEditingUser] = useState<boolean>(false);
  const [editUserName, setEditUserName] = useState<string>('');
  const [editUserEmail, setEditUserEmail] = useState<string>('');
  const [editUserCity, setEditUserCity] = useState<string>('');
  const [editUserPincode, setEditUserPincode] = useState<string>('');
  const [editUserDob, setEditUserDob] = useState<string>('');
  const [editUserEmployment, setEditUserEmployment] = useState<UserProfile['employmentType']>('Salaried');
  const [editUserIncome, setEditUserIncome] = useState<string>('0');
  const [editUserPan, setEditUserPan] = useState<string>('');
  const [editUserAadhaar, setEditUserAadhaar] = useState<string>('');
  const [editUserCompanyName, setEditUserCompanyName] = useState<string>('');
  const [editUserCompanyType, setEditUserCompanyType] = useState<string>('');
  const [editUserWorkExp, setEditUserWorkExp] = useState<string>('');
  const [editUserSalaryBank, setEditUserSalaryBank] = useState<string>('');
  const [editUserHasCreditCard, setEditUserHasCreditCard] = useState<string>('');
  const [editUserCibilScore, setEditUserCibilScore] = useState<string>('');
  const [editUserBusinessName, setEditUserBusinessName] = useState<string>('');
  const [editUserGstNumber, setEditUserGstNumber] = useState<string>('');
  const [editUserKyc, setEditUserKyc] = useState<boolean>(false);
  const [isSavingUserEdit, setIsSavingUserEdit] = useState<boolean>(false);
  const [userEditSuccessMsg, setUserEditSuccessMsg] = useState<string | null>(null);

  // Notification Modal State
  const [notificationTargetUser, setNotificationTargetUser] = useState<UserProfile | null>(null);
  const [notifTitle, setNotifTitle] = useState<string>('Loan Point Update');
  const [notifMessage, setNotifMessage] = useState<string>('');
  const [isSendingNotif, setIsSendingNotif] = useState<boolean>(false);
  const [notifSuccessMsg, setNotifSuccessMsg] = useState<string | null>(null);
  const [showOldMessages, setShowOldMessages] = useState<boolean>(false);

  // Status Update Modal State for Loans
  const [editingApp, setEditingApp] = useState<LoanApplication | null>(null);
  const [viewingLoanDetail, setViewingLoanDetail] = useState<LoanApplication | null>(null);
  const [activeLoanDetailTab, setActiveLoanDetailTab] = useState<'loan' | 'user' | 'property_asset' | 'documents'>('loan');
  const [newStatus, setNewStatus] = useState<ApplicationStatus>('Enquiry Received');
  const [adminRemarks, setAdminRemarks] = useState<string>('');
  const [nextActionNote, setNextActionNote] = useState<string>('');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [isSavingLoan, setIsSavingLoan] = useState<boolean>(false);

  // Status Update Modal State for Insurance
  const [editingInsApp, setEditingInsApp] = useState<InsuranceApplication | null>(null);
  const [newInsStatus, setNewInsStatus] = useState<string>('Request Received');
  const [adminInsRemarks, setAdminInsRemarks] = useState<string>('');
  const [nextInsActionNote, setNextInsActionNote] = useState<string>('');
  const [insSaveSuccessMsg, setInsSaveSuccessMsg] = useState<string | null>(null);
  const [isSavingIns, setIsSavingIns] = useState<boolean>(false);

  // Status Update Modal State for Referrals
  const [editingRefLead, setEditingRefLead] = useState<ReferralLead | null>(null);
  const [newRefStatus, setNewRefStatus] = useState<string>('Referral Submitted');
  const [adminRefRemarks, setAdminRefRemarks] = useState<string>('');
  const [nextRefActionNote, setNextRefActionNote] = useState<string>('');
  const [refPayoutAmount, setRefPayoutAmount] = useState<string>('0');
  const [refPayoutStatus, setRefPayoutStatus] = useState<string>('Pending');
  const [refSaveSuccessMsg, setRefSaveSuccessMsg] = useState<string | null>(null);
  const [isSavingRef, setIsSavingRef] = useState<boolean>(false);

  // Document Inspection Viewer Modal
  const [viewingDocsUser, setViewingDocsUser] = useState<{
    name: string;
    mobile: string;
    documents: DocumentItem[];
  } | null>(null);
  const [selectedDocPreview, setSelectedDocPreview] = useState<DocumentItem | null>(null);

  // Refresh application list from Neon Postgres DB
  const refreshList = async () => {
    setIsLoadingDb(true);
    try {
      const [dbApps, dbIns, dbRefs, dbUsers] = await Promise.all([
        dbSyncService.getAllApplications(),
        dbSyncService.getAllInsuranceApplications(),
        dbSyncService.getAllReferralLeads(),
        dbSyncService.getAllUsers(),
      ]);

      if (dbApps && dbApps.length > 0) {
        setApplications(dbApps);
      } else {
        setApplications([]);
      }

      setInsuranceApps(dbIns || []);
      setReferralLeads(dbRefs || []);
      setRegisteredUsers(dbUsers || []);
    } catch {
      setApplications([]);
    } finally {
      setIsLoadingDb(false);
    }
  };

  useEffect(() => {
    refreshList();
  }, []);

  // Open edit modal for Loan
  const handleOpenEdit = (app: LoanApplication) => {
    setEditingApp(app);
    setNewStatus(app.status);
    setAdminRemarks(app.remarks || '');
    setNextActionNote(app.nextAction || '');
    setSaveSuccessMsg(null);
  };

  // Open edit modal for Insurance
  const handleOpenInsEdit = (app: InsuranceApplication) => {
    setEditingInsApp(app);
    setNewInsStatus(app.status);
    setAdminInsRemarks(app.remarks || '');
    setNextInsActionNote(app.nextAction || '');
    setInsSaveSuccessMsg(null);
  };

  // Open edit modal for Referral
  const handleOpenRefEdit = (ref: ReferralLead) => {
    setEditingRefLead(ref);
    setNewRefStatus(ref.status);
    setAdminRefRemarks(ref.remarks || '');
    setNextRefActionNote(ref.nextAction || '');
    setRefPayoutAmount(ref.payoutAmount ? ref.payoutAmount.toString() : '0');
    setRefPayoutStatus(ref.payoutStatus || 'Pending');
    setRefSaveSuccessMsg(null);
  };

  // Delete customer document - opens interactive input notification modal
  const handleDeleteCustomerDoc = (doc: DocumentItem, targetUser: UserProfile) => {
    setDocToDelete({ doc, targetUser });
    setDocDeleteReason(`Your uploaded ${doc.name || 'document'} was unclear or invalid. Please re-upload a clear copy.`);
  };

  const processConfirmDeleteDoc = async () => {
    if (!docToDelete) return;
    const { doc, targetUser } = docToDelete;
    setIsDeletingDoc(true);

    try {
      const updatedDocs = await dbSyncService.adminDeleteUserDocument(targetUser.id, doc.id);

      // Update local detailedUser and viewingDocsUser states
      if (detailedUser && detailedUser.id === targetUser.id) {
        setDetailedUser({ ...detailedUser, documents: updatedDocs });
      }
      if (viewingDocsUser && viewingDocsUser.mobile === targetUser.mobile) {
        setViewingDocsUser({ ...viewingDocsUser, documents: updatedDocs });
      }
      setRegisteredUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, documents: updatedDocs } : u))
      );

      // Send in-app notification to customer with reason
      const notifMsg = docDeleteReason.trim() || `Your uploaded ${doc.name || 'document'} was removed by Admin. Please re-upload a verified clear copy.`;
      await notificationService.sendAdminNotification(
        targetUser.id,
        targetUser.name,
        targetUser.mobile,
        notifMsg,
        'Document Update Required'
      );

      setDocToDelete(null);
      Alert.alert('Document Removed', 'Document was deleted from the database and a notification with your reason was sent to the customer.');
    } catch {
      Alert.alert('Error', 'Failed to remove document.');
    } finally {
      setIsDeletingDoc(false);
    }
  };

  // View documents for applicant
  const handleViewApplicantDocs = (applicantName?: string, mobile?: string, appDocs?: DocumentItem[]) => {
    if (appDocs && appDocs.length > 0) {
      setViewingDocsUser({
        name: applicantName || 'Applicant',
        mobile: mobile || 'N/A',
        documents: appDocs,
      });
      return;
    }

    // Try finding matching user by mobile
    if (mobile) {
      const cleanMob = mobile.replace(/\D/g, '').slice(-10);
      const matched = registeredUsers.find((u) => u.mobile.replace(/\D/g, '').slice(-10) === cleanMob);
      if (matched && matched.documents && matched.documents.length > 0) {
        setViewingDocsUser({
          name: matched.name || applicantName || 'Applicant',
          mobile: matched.mobile,
          documents: matched.documents,
        });
        return;
      }
    }

    Alert.alert(
      'No Documents Uploaded',
      `No KYC or income documents have been uploaded yet for ${applicantName || 'this customer'}.`
    );
  };

  // Open detailed user view modal
  const handleOpenUserDetail = (user: UserProfile) => {
    setDetailedUser(user);
    setActiveUserDetailTab('overview');
    setIsEditingUser(false);
    setUserEditSuccessMsg(null);
  };

  // Prepare Edit User form with all parameters
  const handleStartEditUser = (user: UserProfile) => {
    setEditUserName(user.name || '');
    setEditUserEmail(user.email || '');
    setEditUserCity(user.city || '');
    setEditUserPincode(user.pincode || '');
    setEditUserDob(user.dob || '');
    setEditUserEmployment(user.employmentType || 'Salaried');
    setEditUserIncome(user.monthlyIncome ? user.monthlyIncome.toString() : '0');
    setEditUserPan(user.panNumber || '');
    setEditUserAadhaar(user.aadhaarNumber || '');
    setEditUserCompanyName(user.companyName || '');
    setEditUserCompanyType(user.companyType || '');
    setEditUserWorkExp(user.workExperience || '');
    setEditUserSalaryBank(user.salaryBank || '');
    setEditUserHasCreditCard(user.hasCreditCard || '');
    setEditUserCibilScore(user.cibilScoreRange || '');
    setEditUserBusinessName(user.registeredBusiness || '');
    setEditUserGstNumber(user.gstin || '');
    setEditUserKyc(Boolean(user.isKycCompleted));
    setIsEditingUser(true);
    setUserEditSuccessMsg(null);
  };

  // Save Edit User changes with all parameters
  const handleSaveUserEdit = async () => {
    if (!detailedUser) return;
    setIsSavingUserEdit(true);
    setUserEditSuccessMsg(null);

    try {
      const updates: Partial<UserProfile> = {
        name: editUserName.trim(),
        email: editUserEmail.trim(),
        city: editUserCity.trim(),
        pincode: editUserPincode.trim(),
        dob: editUserDob.trim(),
        employmentType: editUserEmployment,
        monthlyIncome: parseFloat(editUserIncome) || 0,
        panNumber: editUserPan.trim().toUpperCase(),
        aadhaarNumber: editUserAadhaar.trim(),
        companyName: editUserCompanyName.trim(),
        companyType: editUserCompanyType.trim(),
        workExperience: editUserWorkExp.trim(),
        salaryBank: editUserSalaryBank.trim(),
        hasCreditCard: editUserHasCreditCard.trim(),
        cibilScoreRange: editUserCibilScore.trim(),
        registeredBusiness: editUserBusinessName.trim(),
        gstin: editUserGstNumber.trim().toUpperCase(),
        isKycCompleted: editUserKyc,
      };

      const updatedUser = await dbSyncService.adminUpdateUser(detailedUser.id, updates);
      const mergedUser = updatedUser || { ...detailedUser, ...updates };

      setDetailedUser(mergedUser);
      setRegisteredUsers((prev) =>
        prev.map((u) => (u.id === detailedUser.id ? mergedUser : u))
      );
      setUserEditSuccessMsg('User profile updated successfully in database!');
      setIsEditingUser(false);
    } catch {
      Alert.alert('Error', 'Failed to update user profile in database.');
    } finally {
      setIsSavingUserEdit(false);
    }
  };

  // Create new customer from Admin
  const handleOpenCreateCustomerModal = () => {
    setNewCustName('');
    setNewCustMobile('');
    setNewCustEmail('');
    setNewCustCity('');
    setNewCustEmployment('Salaried');
    setNewCustIncome('');
    setNewCustPan('');
    setNewCustAadhaar('');
    setNewCustKyc(false);
    setCreateCustomerError(null);
    setShowCreateCustomerModal(true);
  };

  const handleCreateCustomerSubmit = async () => {
    if (!newCustName.trim()) {
      setCreateCustomerError('Customer full legal name is required.');
      return;
    }
    const cleanMob = newCustMobile.replace(/\D/g, '').slice(-10);
    if (!cleanMob || cleanMob.length !== 10) {
      setCreateCustomerError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setIsCreatingCustomer(true);
    setCreateCustomerError(null);

    try {
      const payload: Partial<UserProfile> = {
        name: newCustName.trim(),
        mobile: cleanMob,
        email: newCustEmail.trim() || undefined,
        city: newCustCity.trim() || undefined,
        employmentType: newCustEmployment,
        monthlyIncome: parseFloat(newCustIncome) || 0,
        panNumber: newCustPan.trim().toUpperCase() || undefined,
        aadhaarNumber: newCustAadhaar.trim() || undefined,
        isKycCompleted: newCustKyc,
      };

      const createdUser = await dbSyncService.adminCreateUser(payload);
      setRegisteredUsers((prev) => [createdUser, ...prev]);
      setShowCreateCustomerModal(false);
      Alert.alert('Success', `Customer ${createdUser.name} created successfully with ID: ${createdUser.id}`);
    } catch (err: any) {
      setCreateCustomerError(err?.message || 'Failed to create customer. Please check input values.');
    } finally {
      setIsCreatingCustomer(false);
    }
  };

  // Delete Customer Action - Opens custom popup box for confirmation
  const handleDeleteCustomerConfirm = (user: UserProfile) => {
    setCustomerToDelete(user);
  };

  const executeDeleteCustomer = async () => {
    if (!customerToDelete) return;
    setIsDeletingUser(true);
    try {
      const ok = await dbSyncService.adminDeleteUser(customerToDelete.id);
      if (ok) {
        setRegisteredUsers((prev) => prev.filter((u) => u.id !== customerToDelete.id));
        if (detailedUser?.id === customerToDelete.id) {
          setDetailedUser(null);
        }
        setCustomerToDelete(null);
        Alert.alert('Customer Deleted', `Customer profile for ${customerToDelete.name} was successfully removed from the database.`);
      } else {
        Alert.alert('Error', 'Unable to delete customer. Please try again.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to delete customer profile.');
    } finally {
      setIsDeletingUser(false);
    }
  };

  // Open send notification modal
  const handleOpenSendNotification = (user: UserProfile) => {
    setNotificationTargetUser(user);
    setNotifTitle('Loan Point Update');
    setNotifMessage(`Hello ${user.name || 'Customer'}, your application is being reviewed by the Loan Point team.`);
    setNotifSuccessMsg(null);
  };

  // Send Push Notification / In-App Message
  const handleSendNotification = async () => {
    if (!notificationTargetUser) return;
    if (!notifMessage.trim()) {
      Alert.alert('Required', 'Please enter a notification message.');
      return;
    }

    setIsSendingNotif(true);
    try {
      // Dispatches persistent two-way notification so user's bell icon immediately increments +X
      await notificationService.sendAdminNotification(
        notificationTargetUser.id,
        notificationTargetUser.name,
        notificationTargetUser.mobile,
        notifMessage.trim(),
        notifTitle.trim() || 'Loan Point Admin Update'
      );

      setNotifSuccessMsg(`Notification successfully dispatched to ${notificationTargetUser.name}!`);
      setTimeout(() => {
        setNotificationTargetUser(null);
        setNotifSuccessMsg(null);
      }, 1500);
    } catch {
      Alert.alert('Error', 'Failed to dispatch notification.');
    } finally {
      setIsSendingNotif(false);
    }
  };

  // Save Loan Status
  const handleSaveStatus = async () => {
    if (!editingApp) return;
    setIsSavingLoan(true);

    try {
      const nowFormatted = new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

      // Update in-memory loan service
      loanService.updateApplicationStatus(
        editingApp.id,
        newStatus,
        adminRemarks,
        nextActionNote,
        nowFormatted
      );

      // Save directly to Neon Lakebase Postgres
      await dbSyncService.updateApplicationStatus(
        editingApp.id,
        newStatus,
        adminRemarks,
        nextActionNote,
        nowFormatted
      );

      // Also update local state instantly for snappy UI
      setApplications((prev) =>
        prev.map((a) =>
          a.id === editingApp.id
            ? {
              ...a,
              status: newStatus,
              remarks: adminRemarks,
              nextAction: nextActionNote,
              statusUpdatedDate: nowFormatted,
            }
            : a
        )
      );

      setSaveSuccessMsg(`Application ${editingApp.id} updated to "${newStatus}"!`);
      setTimeout(() => {
        setEditingApp(null);
        setSaveSuccessMsg(null);
      }, 700);
    } catch {
      Alert.alert('Error', 'Failed to update application');
    } finally {
      setIsSavingLoan(false);
    }
  };

  // Save Insurance Status
  const handleSaveInsStatus = async () => {
    if (!editingInsApp) return;
    setIsSavingIns(true);

    try {
      const nowIso = new Date().toISOString();
      await dbSyncService.updateInsuranceApplicationStatus(
        editingInsApp.id,
        newInsStatus,
        adminInsRemarks,
        nextInsActionNote,
        nowIso
      );

      setInsuranceApps((prev) =>
        prev.map((ins) =>
          ins.id === editingInsApp.id
            ? {
              ...ins,
              status: newInsStatus as any,
              remarks: adminInsRemarks,
              nextAction: nextInsActionNote,
              statusUpdatedAt: nowIso,
            }
            : ins
        )
      );

      setInsSaveSuccessMsg(`Insurance ${editingInsApp.id} updated to "${newInsStatus}"!`);
      setTimeout(() => {
        setEditingInsApp(null);
        setInsSaveSuccessMsg(null);
      }, 700);
    } catch (err) {
      console.error('Failed to update insurance status:', err);
      Alert.alert('Error', 'Failed to update insurance status');
    } finally {
      setIsSavingIns(false);
    }
  };

  // Save Referral Status
  const handleSaveRefStatus = async () => {
    if (!editingRefLead) return;
    setIsSavingRef(true);

    try {
      const nowIso = new Date().toISOString();
      const numPayout = parseFloat(refPayoutAmount) || 0;
      await dbSyncService.updateReferralLeadStatus(
        editingRefLead.id,
        newRefStatus,
        adminRefRemarks,
        nextRefActionNote,
        numPayout,
        refPayoutStatus,
        nowIso
      );

      setReferralLeads((prev) =>
        prev.map((r) =>
          r.id === editingRefLead.id
            ? {
              ...r,
              status: newRefStatus as any,
              remarks: adminRefRemarks,
              nextAction: nextRefActionNote,
              payoutAmount: numPayout,
              payoutStatus: refPayoutStatus as any,
              statusUpdatedAt: nowIso,
            }
            : r
        )
      );

      setRefSaveSuccessMsg(`Referral ${editingRefLead.id} updated to "${newRefStatus}"!`);

      // Automatically dispatch notification to referring user about update
      try {
        const notifBody = `Your referral lead for ${editingRefLead.friendName} has been updated to "${newRefStatus}". Payout Status: ${refPayoutStatus} (₹${numPayout}).`;
        await notificationService.sendAdminNotification(
          editingRefLead.referrerUserId || editingRefLead.referrerMobile,
          editingRefLead.referrerMobile,
          editingRefLead.referrerMobile,
          notifBody,
          'Referral Update'
        );
      } catch (notifErr) {
        console.warn('Could not dispatch referral notification:', notifErr);
      }

      setTimeout(() => {
        setEditingRefLead(null);
        setRefSaveSuccessMsg(null);
      }, 700);
    } catch (err) {
      console.error('Failed to update referral status:', err);
      Alert.alert('Error', 'Failed to update referral status');
    } finally {
      setIsSavingRef(false);
    }
  };

  // Delete Referral Lead
  const handleDeleteReferral = (ref: ReferralLead) => {
    Alert.alert(
      'Delete Referral Lead',
      `Are you sure you want to delete referral lead "${ref.friendName}" (+91 ${ref.friendMobile})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const ok = await dbSyncService.deleteReferralLead(ref.id);
              if (ok) {
                setReferralLeads((prev) => prev.filter((r) => r.id !== ref.id));
                if (editingRefLead?.id === ref.id) {
                  setEditingRefLead(null);
                }
                // Send notification to referring customer
                try {
                  await notificationService.sendAdminNotification(
                    ref.referrerUserId || ref.referrerMobile,
                    ref.friendName || 'Referral Partner',
                    ref.referrerMobile,
                    `Your referral lead for ${ref.friendName} (${ref.loanProduct}) was closed and removed by Admin.`,
                    'Referral Update'
                  );
                } catch { }
                Alert.alert('Referral Deleted', 'Referral lead was removed and customer notified.');
              } else {
                Alert.alert('Error', 'Failed to delete referral lead.');
              }
            } catch {
              Alert.alert('Error', 'Failed to delete referral lead.');
            }
          },
        },
      ]
    );
  };

  // Make direct phone call or WhatsApp to applicant (strictly from customer's real phone)
  const handleCallApplicant = (phone?: string) => {
    if (!phone) {
      Alert.alert('No Mobile Number', 'This customer does not have a registered mobile number on file.');
      return;
    }
    Linking.openURL(`tel:${phone}`).catch(() => { });
  };

  const handleWhatsAppApplicant = (app: LoanApplication) => {
    if (!app.applicantMobile) {
      Alert.alert('No Mobile Number', 'This applicant does not have a registered mobile number for WhatsApp.');
      return;
    }
    const cleanMob = app.applicantMobile.replace(/\D/g, '').slice(-10);
    const msg = encodeURIComponent(
      `Hello, this is Loan Point Admin regarding your ${app.loanTypeName} application (${app.id}). Current status: ${app.status}.`
    );
    Linking.openURL(`https://wa.me/91${cleanMob}?text=${msg}`).catch(() => { });
  };

  // Open Document File URI
  const handleOpenDocFile = (doc: DocumentItem) => {
    if (!doc.fileUri) {
      Alert.alert('File Unavailable', 'Document file link is missing or not provided.');
      return;
    }
    const isImage =
      doc.fileType?.includes('jpg') ||
      doc.fileType?.includes('jpeg') ||
      doc.fileType?.includes('png') ||
      doc.mimeType?.includes('image') ||
      doc.fileUri.startsWith('data:image');

    if (isImage) {
      setSelectedDocPreview(doc);
    } else {
      Linking.openURL(doc.fileUri).catch(() => {
        Alert.alert('Notice', 'Cannot open document preview directly.');
      });
    }
  };

  // Filtered Loans
  const filteredApps = applications.filter((app) => {
    let matchesFilter = true;
    if (selectedFilter === 'Top Up Requests') {
      matchesFilter = !!app.isTopUp;
    } else if (selectedFilter !== 'All') {
      matchesFilter = app.status === selectedFilter;
    }
    const query = searchQuery.toLowerCase().trim();
    const matchesQuery =
      query === '' ||
      app.id.toLowerCase().includes(query) ||
      app.loanTypeName.toLowerCase().includes(query) ||
      (app.applicantName && app.applicantName.toLowerCase().includes(query)) ||
      (app.applicantMobile && app.applicantMobile.includes(query)) ||
      (app.isTopUp && 'top up'.includes(query)) ||
      app.requestedAmount.toString().includes(query);

    return matchesFilter && matchesQuery;
  });

  // Filtered Insurance
  const filteredInsuranceApps = insuranceApps.filter((app) => {
    const matchesFilter = selectedInsFilter === 'All' ? true : app.status === selectedInsFilter;
    const query = searchQuery.toLowerCase().trim();
    const matchesQuery =
      query === '' ||
      app.id.toLowerCase().includes(query) ||
      (app.insuranceTypeName && app.insuranceTypeName.toLowerCase().includes(query)) ||
      app.insuranceType.toLowerCase().includes(query) ||
      (app.applicantName && app.applicantName.toLowerCase().includes(query)) ||
      (app.mobile && app.mobile.includes(query));

    return matchesFilter && matchesQuery;
  });

  // Filtered Referrals
  const filteredReferralLeads = referralLeads.filter((ref) => {
    const matchesFilter = selectedRefFilter === 'All' ? true : ref.status === selectedRefFilter;
    const query = searchQuery.toLowerCase().trim();
    const matchesQuery =
      query === '' ||
      ref.id.toLowerCase().includes(query) ||
      ref.friendName.toLowerCase().includes(query) ||
      ref.friendMobile.includes(query) ||
      ref.loanProduct.toLowerCase().includes(query) ||
      ref.referrerMobile.includes(query);

    return matchesFilter && matchesQuery;
  });

  // Helper functions for user status classification
  const isUserActive = (u: UserProfile) => {
    const cleanMob = u.mobile.replace(/\D/g, '').slice(-10);
    const hasOpenLoan = applications.some((a) => {
      const mob = (a.applicantMobile || '').replace(/\D/g, '').slice(-10);
      return mob === cleanMob && a.status !== 'Disbursed' && a.status !== 'Rejected';
    });
    const hasOpenIns = insuranceApps.some((ins) => {
      const mob = (ins.mobile || '').replace(/\D/g, '').slice(-10);
      return mob === cleanMob && ins.status !== 'Policy Issued' && ins.status !== 'Rejected';
    });
    return hasOpenLoan || hasOpenIns || Boolean(u.isKycCompleted);
  };

  const isUserClosed = (u: UserProfile) => {
    const cleanMob = u.mobile.replace(/\D/g, '').slice(-10);
    const userLoans = applications.filter((a) => (a.applicantMobile || '').replace(/\D/g, '').slice(-10) === cleanMob);
    if (userLoans.length === 0) return !u.isKycCompleted;
    return userLoans.every((a) => a.status === 'Disbursed' || a.status === 'Rejected');
  };

  const isUserNew = (u: UserProfile) => {
    if (u.createdAt) {
      const createdTime = new Date(u.createdAt).getTime();
      const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
      return createdTime >= thirtyDaysAgo;
    }
    return false;
  };

  // Filtered & Sorted Users (Newest on top)
  const sortedUsers = [...registeredUsers].sort((a, b) => {
    const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return dateB - dateA;
  });

  const filteredUsers = sortedUsers.filter((u) => {
    const query = searchQuery.toLowerCase().trim();
    const matchesQuery =
      query === '' ||
      (u.name && u.name.toLowerCase().includes(query)) ||
      (u.mobile && u.mobile.includes(query)) ||
      (u.email && u.email.toLowerCase().includes(query)) ||
      (u.city && u.city.toLowerCase().includes(query)) ||
      (u.referralCode && u.referralCode.toLowerCase().includes(query)) ||
      (u.id && u.id.toLowerCase().includes(query));

    let matchesFilter = true;
    if (selectedUserFilter === 'Active') {
      matchesFilter = isUserActive(u);
    } else if (selectedUserFilter === 'New') {
      matchesFilter = isUserNew(u);
    } else if (selectedUserFilter === 'Closed') {
      matchesFilter = isUserClosed(u);
    } else if (selectedUserFilter === 'KYC Verified') {
      matchesFilter = Boolean(u.isKycCompleted);
    } else if (selectedUserFilter === 'KYC Pending') {
      matchesFilter = !u.isKycCompleted;
    }

    return matchesQuery && matchesFilter;
  });

  // User tab specific counters
  const totalUserCount = registeredUsers.length;
  const activeUserCount = registeredUsers.filter(isUserActive).length;
  const newUserCount = registeredUsers.filter(isUserNew).length;
  const closedUserCount = registeredUsers.filter(isUserClosed).length;

  // Status Badges
  const getStatusBadgeStyle = (status: ApplicationStatus) => {
    switch (status) {
      case 'Approved':
        return { bg: '#ecfdf5', text: '#15803d', border: '#86efac' };
      case 'Disbursed':
        return { bg: '#fee2e2', text: '#dc2626', border: '#fca5a5' };
      case 'Processing':
        return { bg: '#eef0fa', text: '#2d3091', border: '#c7d2fe' };
      case 'Rejected':
        return { bg: '#fef2f2', text: '#991b1b', border: '#fecaca' };
      case 'Application Submitted':
        return { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' };
      case 'Documents Pending':
        return { bg: '#fef3c7', text: '#b45309', border: '#fde68a' };
      case 'Application Sent':
        return { bg: '#fef9c3', text: '#a16207', border: '#fef08a' };
      default:
        return { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' };
    }
  };

  const getInsuranceBadgeStyle = (status: string) => {
    switch (status) {
      case 'Policy Issued':
        return { bg: '#ecfdf5', text: '#15803d', border: '#86efac' };
      case 'Rejected':
        return { bg: '#fef2f2', text: '#dc2626', border: '#fca5a5' };
      case 'Quote Shared':
        return { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' };
      case 'Inspection Scheduled':
        return { bg: '#fffbeb', text: '#d97706', border: '#fde68a' };
      case 'Documents Verified':
        return { bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0' };
      default:
        return { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' };
    }
  };

  const getReferralBadgeStyle = (status: string) => {
    switch (status) {
      case 'Disbursed':
        return { bg: '#ecfdf5', text: '#15803d', border: '#86efac' };
      case 'Loan Approval':
        return { bg: '#fffbeb', text: '#d97706', border: '#fde68a' };
      case 'Login / Application':
        return { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' };
      case 'Rejected':
        return { bg: '#fef2f2', text: '#dc2626', border: '#fca5a5' };
      default:
        return { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' };
    }
  };

  // Graphical Analytics Aggregations
  // 1. Product Volume Breakdown
  const productVolumeMap: Record<string, { count: number; volume: number }> = {};
  applications.forEach((app) => {
    const key = app.loanTypeName || 'Personal Loan';
    if (!productVolumeMap[key]) {
      productVolumeMap[key] = { count: 0, volume: 0 };
    }
    productVolumeMap[key].count += 1;
    productVolumeMap[key].volume += app.requestedAmount || 0;
  });
  const productList = Object.entries(productVolumeMap).sort((a, b) => b[1].volume - a[1].volume);
  const maxProductVolume = Math.max(...productList.map((p) => p[1].volume), 1);

  // 2. Loan Status Distribution Counts
  const statusCounts: Record<string, number> = {
    Approved: applications.filter((a) => a.status === 'Approved').length,
    Disbursed: applications.filter((a) => a.status === 'Disbursed').length,
    Processing: applications.filter((a) => a.status === 'Processing').length,
    Pending: applications.filter((a) => a.status === 'Documents Pending' || a.status === 'Enquiry Received' || a.status === 'Application Sent').length,
    Rejected: applications.filter((a) => a.status === 'Rejected').length,
  };
  const totalAppsForChart = Math.max(applications.length, 1);

  // 3. User KYC Distribution
  const kycVerifiedUsers = registeredUsers.filter((u) => u.isKycCompleted).length;
  const kycPendingUsers = Math.max(registeredUsers.length - kycVerifiedUsers, 0);
  const totalUsersForChart = Math.max(registeredUsers.length, 1);

  // 4. Real 6-Month Trajectory Dynamic Calculation (100% Real Database Values)
  const monthlyTimeline = (() => {
    const months: { label: string; count: number; volume: number; sanctionedCount: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleString('en-US', { month: 'short' });
      months.push({ label, count: 0, volume: 0, sanctionedCount: 0 });
    }

    applications.forEach((app) => {
      let d: Date | null = null;
      if (app.submissionDate) {
        const parsed = Date.parse(app.submissionDate);
        if (!isNaN(parsed)) d = new Date(parsed);
      }
      if (!d && (app as any).createdAt) {
        const parsed = Date.parse((app as any).createdAt);
        if (!isNaN(parsed)) d = new Date(parsed);
      }
      if (!d) d = new Date(); // default to current date

      const mIdx = d.getMonth();
      const y = d.getFullYear();
      const found = months.find((m, idx) => {
        const refD = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
        return refD.getMonth() === mIdx && refD.getFullYear() === y;
      });

      const isSanctioned = app.status === 'Approved' || app.status === 'Disbursed';
      if (found) {
        found.count += 1;
        found.volume += (app.requestedAmount || 0);
        if (isSanctioned) found.sanctionedCount += 1;
      } else {
        // Latest bucket
        months[months.length - 1].count += 1;
        months[months.length - 1].volume += (app.requestedAmount || 0);
        if (isSanctioned) months[months.length - 1].sanctionedCount += 1;
      }
    });

    return months;
  })();

  const maxMonthlyVolume = Math.max(...monthlyTimeline.map((m) => m.volume), 1);
  const maxMonthlyCount = Math.max(...monthlyTimeline.map((m) => m.count), 1);

  // Real growth percentage comparing last 2 months:
  const prevMonthVol = monthlyTimeline[monthlyTimeline.length - 2]?.volume || 0;
  const currentMonthVol = monthlyTimeline[monthlyTimeline.length - 1]?.volume || 0;
  const realGrowthPct = prevMonthVol > 0
    ? Math.round(((currentMonthVol - prevMonthVol) / prevMonthVol) * 100)
    : (currentMonthVol > 0 ? 100 : 0);

  // Metrics
  const totalVolume = applications.reduce((acc, app) => acc + (app.requestedAmount || 0), 0);
  const approvedCount = applications.filter((a) => a.status === 'Approved' || a.status === 'Disbursed').length;
  const pendingCount = applications.filter(
    (a) => a.status === 'Documents Pending' || a.status === 'Enquiry Received' || a.status === 'Application Sent'
  ).length;

  const formatExportDateInput = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
    return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
  };

  const parseExportDate = (raw?: string | null): number | null => {
    if (!raw) return null;
    const str = String(raw).trim();
    if (!str) return null;
    const ddmmyyyy = str.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
    if (ddmmyyyy) {
      const d = new Date(Number(ddmmyyyy[3]), Number(ddmmyyyy[2]) - 1, Number(ddmmyyyy[1]));
      return Number.isNaN(d.getTime()) ? null : d.setHours(0, 0, 0, 0);
    }
    const yyyymmdd = str.match(/^(\d{4})[-/](\d{2})[-/](\d{2})/);
    if (yyyymmdd) {
      const d = new Date(Number(yyyymmdd[1]), Number(yyyymmdd[2]) - 1, Number(yyyymmdd[3]));
      return Number.isNaN(d.getTime()) ? null : d.setHours(0, 0, 0, 0);
    }
    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.setHours(0, 0, 0, 0);
  };

  const openExportModal = (format: 'csv' | 'xls') => {
    setExportFormat(format);
    setExportFilterError('');
    setShowExportFilterModal(true);
  };

  const applyQuickExportRange = (days: number) => {
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - days);
    const fmt = (d: Date) =>
      `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
    setExportDateMode('range');
    setExportFromDate(fmt(from));
    setExportToDate(fmt(to));
  };

  const getExportTabData = (dateMode: 'all' | 'range' = 'all', fromStr = '', toStr = '') => {
    let headers: string[] = [];
    let rows: any[][] = [];
    const filePrefix = activeAdminTab;

    const fromTs = dateMode === 'range' ? parseExportDate(fromStr) : null;
    const toTs = dateMode === 'range' ? parseExportDate(toStr) : null;

    const matchesDateFilter = (rawDate?: string | null) => {
      if (dateMode === 'all') return true;
      const itemTs = parseExportDate(rawDate);
      if (itemTs === null) return false;
      if (fromTs !== null && itemTs < fromTs) return false;
      if (toTs !== null && itemTs > toTs) return false;
      return true;
    };

    if (activeAdminTab === 'loans') {
      headers = ['App ID', 'Applicant Name', 'Mobile', 'Loan Type', 'Amount', 'Status', 'Bank Name', 'Submission Date', 'Remarks'];
      rows = filteredApps
        .filter((a) => matchesDateFilter(a.submissionDate || (a as any).createdAt))
        .map((a) => [
          a.id,
          a.applicantName || '',
          a.applicantMobile || '',
          a.loanTypeName,
          a.requestedAmount,
          a.status,
          a.bankName || '',
          a.submissionDate || '',
          a.remarks || '',
        ]);
    } else if (activeAdminTab === 'insurance') {
      headers = ['Request ID', 'Applicant Name', 'Mobile', 'Insurance Type', 'Status', 'Remarks'];
      rows = filteredInsuranceApps
        .filter((ins) => matchesDateFilter((ins as any).createdAt || (ins as any).submissionDate))
        .map((ins) => [
          ins.id,
          ins.applicantName || '',
          ins.mobile || '',
          ins.insuranceTypeName || ins.insuranceType,
          ins.status,
          ins.remarks || '',
        ]);
    } else if (activeAdminTab === 'referrals') {
      headers = ['Lead ID', 'Friend Name', 'Friend Mobile', 'Product', 'City', 'Status', 'Payout Amount', 'Payout Status', 'Referrer Mobile'];
      rows = filteredReferralLeads
        .filter((r) => matchesDateFilter((r as any).createdAt))
        .map((r) => [
          r.id,
          r.friendName,
          r.friendMobile,
          r.loanProduct,
          r.city || '',
          r.status,
          r.payoutAmount || 0,
          r.payoutStatus || 'Pending',
          r.referrerMobile,
        ]);
    } else if (activeAdminTab === 'users') {
      headers = ['Name', 'Mobile', 'Email', 'City', 'Employment', 'Monthly Income', 'PAN', 'KYC Verified', 'Referral Code'];
      rows = filteredUsers
        .filter((u) => matchesDateFilter((u as any).createdAt))
        .map((u) => [
          u.name || '',
          u.mobile,
          u.email || '',
          u.city || '',
          u.employmentType || '',
          u.monthlyIncome || 0,
          u.panNumber || '',
          u.isKycCompleted ? 'Yes' : 'No',
          u.referralCode || u.mobile,
        ]);
    } else {
      headers = ['Message ID', 'User Name', 'User Mobile', 'Title', 'Message', 'Date'];
      rows = customerMessages
        .filter((m) => matchesDateFilter(m.createdAt))
        .map((m) => [
          m.id || '',
          m.userName || '',
          m.userMobile || '',
          m.title || '',
          m.message || '',
          m.createdAt || '',
        ]);
    }

    return { headers, rows, filePrefix };
  };

  const handleExportCurrentTabCsv = async (dateMode: 'all' | 'range' = 'all', fromStr = '', toStr = '') => {
    const escapeCsv = (val: any) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };

    const { headers, rows, filePrefix } = getExportTabData(dateMode, fromStr, toStr);

    if (rows.length === 0) {
      Alert.alert('No Data', `No ${activeAdminTab} records available to export.`);
      return;
    }

    const csvContent = [
      headers.map(escapeCsv).join(','),
      ...rows.map((r) => r.map(escapeCsv).join(',')),
    ].join('\n');

    const fileName = `loanpoint_${filePrefix}_${new Date().toISOString().slice(0, 10)}.csv`;

    try {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', fileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        return;
      }

      const fileUri = `${(FileSystem as any).documentDirectory || (FileSystem as any).cacheDirectory}${fileName}`;
      await FileSystem.writeAsStringAsync(fileUri, csvContent, { encoding: 'utf8' as any });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: `Download ${fileName}`,
        });
      } else {
        Alert.alert('CSV Saved', `Saved to ${fileUri}`);
      }
    } catch (err: any) {
      Alert.alert('Export Failed', err?.message || 'Could not export CSV file.');
    }
  };

  const handleSyncGoogleSheet = async () => {
    const tabsToSync = [
      {
        tabName: 'Loans',
        headers: ['App ID', 'Applicant Name', 'Mobile', 'Loan Type', 'Amount', 'Status', 'Bank Name', 'Submission Date', 'Remarks'],
        rows: filteredApps.map((a) => [
          a.id,
          a.applicantName || '',
          a.applicantMobile || '',
          a.loanTypeName,
          a.requestedAmount,
          a.status,
          a.bankName || '',
          a.submissionDate || '',
          a.remarks || '',
        ]),
      },
      {
        tabName: 'Insurance',
        headers: ['Request ID', 'Applicant Name', 'Mobile', 'Insurance Type', 'Status', 'Remarks'],
        rows: filteredInsuranceApps.map((ins) => [
          ins.id,
          ins.applicantName || '',
          ins.mobile || '',
          ins.insuranceTypeName || ins.insuranceType,
          ins.status,
          ins.remarks || '',
        ]),
      },
      {
        tabName: 'Referrals',
        headers: ['Lead ID', 'Friend Name', 'Friend Mobile', 'Product', 'City', 'Status', 'Payout Amount', 'Payout Status', 'Referrer Mobile'],
        rows: filteredReferralLeads.map((r) => [
          r.id,
          r.friendName,
          r.friendMobile,
          r.loanProduct,
          r.city || '',
          r.status,
          r.payoutAmount || 0,
          r.payoutStatus || 'Pending',
          r.referrerMobile,
        ]),
      },
      {
        tabName: 'Users',
        headers: ['Name', 'Mobile', 'Email', 'City', 'Employment', 'Monthly Income', 'PAN', 'KYC Verified', 'Referral Code'],
        rows: filteredUsers.map((u) => [
          u.name || '',
          u.mobile,
          u.email || '',
          u.city || '',
          u.employmentType || '',
          u.monthlyIncome || 0,
          u.panNumber || '',
          u.isKycCompleted ? 'Yes' : 'No',
          u.referralCode || u.mobile,
        ]),
      },
      {
        tabName: 'Messages',
        headers: ['Message ID', 'User Name', 'User Mobile', 'Title', 'Message', 'Date'],
        rows: customerMessages.map((m) => [
          m.id || '',
          m.userName || '',
          m.userMobile || '',
          m.title || '',
          m.message || '',
          m.createdAt || '',
        ]),
      },
    ];

    try {
      const summary: string[] = [];
      for (const tab of tabsToSync) {
        const res = await apiRequest('/admin/sync-google-sheet', {
          method: 'POST',
          body: JSON.stringify(tab),
        });
        summary.push(`${tab.tabName}: ${res?.updatedRows ?? tab.rows.length}`);
      }
      Alert.alert('Google Sheet Synced', `All data synced:\n${summary.join('\n')}`);
    } catch (err: any) {
      Alert.alert('Sync Failed', err?.message || 'Could not sync to Google Sheet.');
    }
  };

  const handleExportCurrentTabXls = async (dateMode: 'all' | 'range' = 'all', fromStr = '', toStr = '') => {
    const { headers, rows, filePrefix } = getExportTabData(dateMode, fromStr, toStr);

    if (rows.length === 0) {
      Alert.alert('No Data', `No ${activeAdminTab} records available to export.`);
      return;
    }

    const escapeHtml = (val: any) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const getCellStyle = (val: any, rowIdx: number) => {
      const normalized = String(val ?? '').trim().toLowerCase();
      if (['approved', 'disbursed', 'active', 'yes', 'paid', 'completed', 'verified'].includes(normalized)) {
        return 'background-color:#DCFCE7;color:#166534;font-weight:bold;';
      }
      if (['in progress', 'pending', 'under review', 'processing', 'submitted', 'in_progress'].includes(normalized)) {
        return 'background-color:#FEF3C7;color:#92400E;font-weight:bold;';
      }
      if (['rejected', 'hold', 'failed', 'no', 'cancelled', 'inactive'].includes(normalized)) {
        return 'background-color:#FEE2E2;color:#991B1B;font-weight:bold;';
      }
      return rowIdx % 2 === 1
        ? 'background-color:#F8FAFC;color:#0F172A;'
        : 'background-color:#FFFFFF;color:#0F172A;';
    };

    const headerCells = headers
      .map((h) => `<th style="background-color:#075665;color:#FFFFFF;font-weight:bold;padding:8px;border:1px solid #CBD5E1;text-align:left;">${escapeHtml(h)}</th>`)
      .join('');

    const bodyRows = rows
      .map((r, rowIdx) => {
        const cells = r
          .map((cell) => `<td style="${getCellStyle(cell, rowIdx)}padding:6px 8px;border:1px solid #CBD5E1;">${escapeHtml(cell)}</td>`)
          .join('');
        return `<tr>${cells}</tr>`;
      })
      .join('');

    const xlsContent = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8" /></head><body><table border="1" cellspacing="0" cellpadding="4"><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></body></html>`;
    const fileName = `loanpoint_${filePrefix}_${new Date().toISOString().slice(0, 10)}.xls`;

    try {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const blob = new Blob([xlsContent], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', fileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        return;
      }

      const fileUri = `${(FileSystem as any).documentDirectory || (FileSystem as any).cacheDirectory}${fileName}`;
      await FileSystem.writeAsStringAsync(fileUri, xlsContent, { encoding: 'utf8' as any });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/vnd.ms-excel',
          dialogTitle: `Download ${fileName}`,
        });
      } else {
        Alert.alert('Excel Saved', `Saved to ${fileUri}`);
      }
    } catch (err: any) {
      Alert.alert('Export Failed', err?.message || 'Could not export Excel file.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Top Admin Header Bar */}
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {/* 3-Line Hamburger Menu Button */}
            <TouchableOpacity
              style={styles.menuDrawerBtn}
              onPress={() => setShowMenuDrawer(true)}
              activeOpacity={0.75}
              accessibilityLabel="Open Navigation Options"
            >
              <Ionicons name="menu" size={22} color="#ffffff" />
            </TouchableOpacity>

            <View style={styles.adminBadge}>
              <Ionicons name="shield-checkmark" size={14} color="#ffffff" />
              <Text style={styles.adminBadgeText}>ADMIN CONSOLE</Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.logoutBtn} onPress={onLogout} activeOpacity={0.7}>
              <Ionicons name="log-out-outline" size={16} color="#ef4444" />
              <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.headerWelcome}>
          Welcome, {currentUser?.name || 'Loan Point Administrator'}
        </Text>
        <Text style={styles.headerSub}>Loan Point Central Management System</Text>

        {/* 4 Segmented Tabs: Loans, Insurance, Referrals, Registered Users */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.topTabsContainer}
        >
          {/* 1. Loan Applications */}
          <TouchableOpacity
            style={[styles.topTabBtn, activeAdminTab === 'loans' && styles.topTabBtnActive]}
            onPress={() => setActiveAdminTab('loans')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="cash"
              size={15}
              color={activeAdminTab === 'loans' ? '#075665' : '#ffffff'}
            />
            <Text
              style={[styles.topTabBtnText, activeAdminTab === 'loans' && styles.topTabBtnTextActive]}
              numberOfLines={1}
            >
              Loans ({applications.length})
            </Text>
          </TouchableOpacity>

          {/* 2. Insurance Requests */}
          <TouchableOpacity
            style={[styles.topTabBtn, activeAdminTab === 'insurance' && styles.topTabBtnActive]}
            onPress={() => setActiveAdminTab('insurance')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="shield-checkmark"
              size={15}
              color={activeAdminTab === 'insurance' ? '#075665' : '#ffffff'}
            />
            <Text
              style={[styles.topTabBtnText, activeAdminTab === 'insurance' && styles.topTabBtnTextActive]}
              numberOfLines={1}
            >
              Insurance ({insuranceApps.length})
            </Text>
          </TouchableOpacity>

          {/* 3. Referrals */}
          <TouchableOpacity
            style={[styles.topTabBtn, activeAdminTab === 'referrals' && styles.topTabBtnActive]}
            onPress={() => setActiveAdminTab('referrals')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="gift"
              size={15}
              color={activeAdminTab === 'referrals' ? '#075665' : '#ffffff'}
            />
            <Text
              style={[styles.topTabBtnText, activeAdminTab === 'referrals' && styles.topTabBtnTextActive]}
              numberOfLines={1}
            >
              Referrals ({referralLeads.length})
            </Text>
          </TouchableOpacity>

          {/* 4. Registered Users */}
          <TouchableOpacity
            style={[styles.topTabBtn, activeAdminTab === 'users' && styles.topTabBtnActive]}
            onPress={() => setActiveAdminTab('users')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="people"
              size={15}
              color={activeAdminTab === 'users' ? '#075665' : '#ffffff'}
            />
            <Text
              style={[styles.topTabBtnText, activeAdminTab === 'users' && styles.topTabBtnTextActive]}
              numberOfLines={1}
            >
              Users ({registeredUsers.length})
            </Text>
          </TouchableOpacity>

          {/* 5. Customer Messages */}
          <TouchableOpacity
            style={[styles.topTabBtn, activeAdminTab === 'messages' && styles.topTabBtnActive]}
            onPress={() => setActiveAdminTab('messages')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="chatbubbles"
              size={15}
              color={activeAdminTab === 'messages' ? '#075665' : '#ffffff'}
            />
            <Text
              style={[styles.topTabBtnText, activeAdminTab === 'messages' && styles.topTabBtnTextActive]}
              numberOfLines={1}
            >
              Messages ({customerMessages.length})
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Graphical Reports Header Bar & Toggle Button */}
        <View style={styles.graphToggleContainer}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <View style={[styles.graphIconBadge, showGraphicalReports && { backgroundColor: '#059669' }]}>
              <Ionicons name="stats-chart" size={15} color="#ffffff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.graphToggleTitle}>Graphical Analytics</Text>
              <Text style={styles.graphToggleSub}>Visual breakdown of loans, volumes & KYC</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.graphToggleBtn, showGraphicalReports && styles.graphToggleBtnActive]}
            onPress={() => setShowGraphicalReports(!showGraphicalReports)}
            activeOpacity={0.8}
          >
            <Ionicons
              name={showGraphicalReports ? 'eye-off-outline' : 'pie-chart-outline'}
              size={14}
              color={showGraphicalReports ? '#ffffff' : '#059669'}
            />
            <Text style={[styles.graphToggleBtnText, showGraphicalReports && { color: '#ffffff' }]}>
              {showGraphicalReports ? 'Hide Graphs' : 'View Graphs'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ---------------- INTERACTIVE GRAPHICAL CHARTS DASHBOARD (ONLY WHEN TOGGLED) ---------------- */}
        {showGraphicalReports && (
          <View style={styles.chartsCard}>
            {/* Chart Module Tabs - 4 Rich Graphical Perspectives */}
            <View style={styles.chartTabsRow}>
              {[
                { id: 'status', label: 'Status Donut', icon: 'pie-chart' },
                { id: 'products', label: 'Volume Bars', icon: 'bar-chart' },
                { id: 'growth', label: 'Trend Curve', icon: 'trending-up' },
                { id: 'kyc', label: 'KYC Gauge', icon: 'shield-checkmark' },
              ].map((tab) => {
                const isActive = activeChartTab === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[styles.chartTabBtn, isActive && styles.chartTabBtnActive]}
                    onPress={() => setActiveChartTab(tab.id as any)}
                    activeOpacity={0.75}
                  >
                    <Ionicons
                      name={tab.icon as any}
                      size={12}
                      color={isActive ? '#ffffff' : '#64748b'}
                    />
                    <Text style={[styles.chartTabText, isActive && styles.chartTabTextActive]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* ================= MODERN GRAPH TYPE 1: STATUS DONUT CHART ================= */}
            {activeChartTab === 'status' && (
              <View style={{ marginTop: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.chartSectionTitle}>Portfolio Status Donut</Text>
                    <Text style={styles.chartSectionSub}>Interactive distribution of all {applications.length} loan applications</Text>
                  </View>
                  <View style={styles.chartTotalBadge}>
                    <Text style={styles.chartTotalBadgeText}>{applications.length} Total</Text>
                  </View>
                </View>

                {/* SVG Visual Donut Diagram */}
                <View style={styles.donutContainer}>
                  {applications.length === 0 ? (
                    <View style={{ alignItems: 'center', paddingVertical: 18 }}>
                      <Ionicons name="pie-chart-outline" size={38} color="#cbd5e1" />
                      <Text style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>No applications recorded yet</Text>
                    </View>
                  ) : (
                    <>
                      <Svg width={140} height={140} viewBox="0 0 100 100">
                    <Circle
                      cx="50"
                      cy="50"
                      r="38"
                      stroke="#f1f5f9"
                      strokeWidth="14"
                      fill="none"
                    />
                    {(() => {
                      const circum = 2 * Math.PI * 38;
                      const appPct = (statusCounts.Approved / totalAppsForChart);
                      const disbPct = (statusCounts.Disbursed / totalAppsForChart);
                      const procPct = (statusCounts.Processing / totalAppsForChart);
                      const pendPct = (statusCounts.Pending / totalAppsForChart);
                      const rejPct = (statusCounts.Rejected / totalAppsForChart);

                      let offset = 0;
                      const strokes = [
                        { color: '#059669', pct: appPct },
                        { color: '#008ecc', pct: disbPct },
                        { color: '#2d3091', pct: procPct },
                        { color: '#d97706', pct: pendPct },
                        { color: '#ee1c25', pct: rejPct },
                      ];

                      return strokes.map((s, i) => {
                        const strokeLen = s.pct * circum;
                        const strokeDasharray = `${strokeLen} ${circum - strokeLen}`;
                        const strokeDashoffset = -offset;
                        offset += strokeLen;
                        return (
                          <Circle
                            key={i}
                            cx="50"
                            cy="50"
                            r="38"
                            stroke={s.color}
                            strokeWidth="14"
                            strokeDasharray={strokeDasharray}
                            strokeDashoffset={strokeDashoffset}
                            fill="none"
                            strokeLinecap="round"
                            transform="rotate(-90 50 50)"
                          />
                        );
                      });
                    })()}
                  </Svg>
                  <View style={styles.donutCenterLabel}>
                    <Text style={styles.donutCenterNumber}>
                      {Math.round(((statusCounts.Approved + statusCounts.Disbursed) / totalAppsForChart) * 100)}%
                    </Text>
                    <Text style={styles.donutCenterSub}>Sanctioned</Text>
                  </View>
                    </>
                  )}
                </View>

                {/* Modern Status Breakdown Grid */}
                <View style={styles.statusLegendGrid}>
                  {[
                    { label: 'Approved', count: statusCounts.Approved, color: '#059669', bg: '#ecfdf5', icon: 'checkmark-circle' },
                    { label: 'Disbursed', count: statusCounts.Disbursed, color: '#008ecc', bg: '#e0f2fe', icon: 'wallet' },
                    { label: 'Processing', count: statusCounts.Processing, color: '#2d3091', bg: '#eef0fa', icon: 'sync' },
                    { label: 'Under Review', count: statusCounts.Pending, color: '#d97706', bg: '#fffbeb', icon: 'time' },
                    { label: 'Rejected', count: statusCounts.Rejected, color: '#ee1c25', bg: '#fef2f2', icon: 'close-circle' },
                  ].map((s) => {
                    const pct = Math.round((s.count / totalAppsForChart) * 100);
                    return (
                      <View key={s.label} style={[styles.modernStatusCard, { borderLeftColor: s.color }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                            <Ionicons name={s.icon as any} size={13} color={s.color} />
                            <Text style={styles.modernStatusCardLabel}>{s.label}</Text>
                          </View>
                          <Text style={[styles.modernStatusCardPct, { color: s.color }]}>{pct}%</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 4 }}>
                          <Text style={[styles.modernStatusCardCount, { color: s.color }]}>{s.count}</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}

            {/* ================= MODERN GRAPH TYPE 2: VERTICAL 3D BAR COLUMNS ================= */}
            {activeChartTab === 'products' && (
              <View style={{ marginTop: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.chartSectionTitle}>Product Volume Breakdown</Text>
                    <Text style={styles.chartSectionSub}>Comparing loan capital requested in ₹ Lakhs</Text>
                  </View>
                  <View style={styles.chartTotalBadge}>
                    <Text style={styles.chartTotalBadgeText}>₹{(totalVolume / 100000).toFixed(1)}L</Text>
                  </View>
                </View>

                {productList.length === 0 ? (
                  <Text style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', paddingVertical: 20 }}>
                    No product loans recorded yet.
                  </Text>
                ) : (
                  <View style={styles.verticalBarChartContainer}>
                    {/* Bar Chart Columns */}
                    <View style={styles.barColumnsRow}>
                      {productList.slice(0, 6).map(([name, stat], idx) => {
                        const heightPct = Math.max(Math.round((stat.volume / maxProductVolume) * 100), 12);
                        const inLakhs = (stat.volume / 100000).toFixed(1);
                        const palette = ['#075665', '#008ecc', '#2d3091', '#059669', '#d97706', '#c5168d'];
                        const colColor = palette[idx % palette.length];
                        const shortName = name.replace(' Loan', '').slice(0, 7);

                        return (
                          <View key={name} style={styles.singleBarColumn}>
                            <Text style={styles.barValueTop}>₹{inLakhs}L</Text>
                            <View style={styles.barColumnTrack}>
                              <View
                                style={[
                                  styles.barColumnFill,
                                  { height: `${heightPct}%`, backgroundColor: colColor },
                                ]}
                              />
                            </View>
                            <Text style={styles.barLabelBottom} numberOfLines={1}>{shortName}</Text>
                            <Text style={styles.barSubCount}>{stat.count}</Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* ================= MODERN GRAPH TYPE 3: TRAJECTORY TREND CURVE (100% REAL DATA) ================= */}
            {activeChartTab === 'growth' && (
              <View style={{ marginTop: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.chartSectionTitle}>Monthly Loan Trajectory</Text>
                    <Text style={styles.chartSectionSub}>Real monthly volume & application intake</Text>
                  </View>
                  <View style={[styles.chartTotalBadge, { backgroundColor: realGrowthPct >= 0 ? '#ecfdf5' : '#fef2f2' }]}>
                    <Text style={[styles.chartTotalBadgeText, { color: realGrowthPct >= 0 ? '#059669' : '#dc2626' }]}>
                      {realGrowthPct >= 0 ? `+${realGrowthPct}%` : `${realGrowthPct}%`} {realGrowthPct >= 0 ? '↗' : '↘'}
                    </Text>
                  </View>
                </View>

                {/* SVG Trend Curve Calculated from REAL Monthly Timeline */}
                <View style={styles.trendSvgContainer}>
                  {applications.length === 0 ? (
                    <Text style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', paddingVertical: 24 }}>
                      No applications recorded yet. Curve will plot automatically as loans are submitted.
                    </Text>
                  ) : (
                    <>
                      <Svg width="100%" height={120} viewBox="0 0 300 120">
                        <Defs>
                          <LinearGradient id="realTrendGrad" x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0" stopColor="#008ecc" stopOpacity="0.45" />
                            <Stop offset="1" stopColor="#008ecc" stopOpacity="0.0" />
                          </LinearGradient>
                        </Defs>
                        {(() => {
                          const pts = monthlyTimeline.map((m, i) => {
                            const x = 20 + i * 52;
                            // scale y between 20 (max) and 100 (min/zero)
                            const y = maxMonthlyVolume > 0
                              ? Math.round(100 - (m.volume / maxMonthlyVolume) * 75)
                              : 100;
                            return { x, y, volume: m.volume, count: m.count };
                          });

                          // Generate smooth SVG path
                          let pathD = `M ${pts[0].x} ${pts[0].y}`;
                          for (let i = 1; i < pts.length; i++) {
                            const prev = pts[i - 1];
                            const cur = pts[i];
                            const cx = (prev.x + cur.x) / 2;
                            pathD += ` Q ${cx} ${prev.y} ${cur.x} ${cur.y}`;
                          }
                          const areaD = `${pathD} L ${pts[pts.length - 1].x} 115 L ${pts[0].x} 115 Z`;

                          return (
                            <>
                              <Path d={areaD} fill="url(#realTrendGrad)" />
                              <Path d={pathD} stroke="#075665" strokeWidth="3.5" fill="none" strokeLinecap="round" />
                              {pts.map((pt, i) => (
                                <Circle
                                  key={i}
                                  cx={pt.x}
                                  cy={pt.y}
                                  r={pt.volume > 0 ? 4.5 : 3}
                                  fill={pt.volume > 0 ? '#008ecc' : '#94a3b8'}
                                  stroke="#ffffff"
                                  strokeWidth="2"
                                />
                              ))}
                            </>
                          );
                        })()}
                      </Svg>

                      {/* Real Months Labels & Volume in Lakhs */}
                      <View style={styles.trendMonthsRow}>
                        {monthlyTimeline.map((m) => (
                          <View key={m.label} style={{ alignItems: 'center' }}>
                            <Text style={styles.trendMonthText}>{m.label}</Text>
                            <Text style={{ fontSize: 9.5, color: m.volume > 0 ? '#075665' : '#94a3b8', fontWeight: '700' }}>
                              ₹{(m.volume / 100000).toFixed(1)}L
                            </Text>
                          </View>
                        ))}
                      </View>
                    </>
                  )}
                </View>

                {/* Real Highlights from actual database metrics */}
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <View style={[styles.userRatioBox, { borderLeftColor: '#075665' }]}>
                    <Text style={{ fontSize: 10.5, color: '#64748b', fontWeight: '700' }}>Avg. Ticket</Text>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#075665' }}>
                      ₹{applications.length > 0 ? (totalVolume / applications.length / 100000).toFixed(1) : '0.0'}L
                    </Text>
                    <Text style={{ fontSize: 10, color: '#94a3b8' }}>Real Per App</Text>
                  </View>
                  <View style={[styles.userRatioBox, { borderLeftColor: '#059669' }]}>
                    <Text style={{ fontSize: 10.5, color: '#64748b', fontWeight: '700' }}>Sanction Ratio</Text>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#059669' }}>
                      {applications.length > 0 ? Math.round(((statusCounts.Approved + statusCounts.Disbursed) / applications.length) * 100) : 0}%
                    </Text>
                    <Text style={{ fontSize: 10, color: '#94a3b8' }}>{approvedCount} Sanctioned</Text>
                  </View>
                  <View style={[styles.userRatioBox, { borderLeftColor: '#2d3091' }]}>
                    <Text style={{ fontSize: 10.5, color: '#64748b', fontWeight: '700' }}>Active Pipeline</Text>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#2d3091' }}>
                      {statusCounts.Processing + statusCounts.Pending}
                    </Text>
                    <Text style={{ fontSize: 10, color: '#94a3b8' }}>Review/Processing</Text>
                  </View>
                </View>
              </View>
            )}

            {/* ================= MODERN GRAPH TYPE 4: KYC COMPLIANCE GAUGE ================= */}
            {activeChartTab === 'kyc' && (
              <View style={{ marginTop: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.chartSectionTitle}>Customer KYC & Compliance</Text>
                    <Text style={styles.chartSectionSub}>Verified identity ratio across {registeredUsers.length} registered customers</Text>
                  </View>
                  <View style={[styles.chartTotalBadge, { backgroundColor: '#f0fdf4' }]}>
                    <Text style={[styles.chartTotalBadgeText, { color: '#16a34a' }]}>
                      {Math.round((kycVerifiedUsers / totalUsersForChart) * 100)}% KYC
                    </Text>
                  </View>
                </View>

                {/* Dual Radial Dial / Progress Track */}
                <View style={styles.kycGaugeCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons name="shield-checkmark" size={16} color="#059669" />
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#0f172a' }}>Verified Customers</Text>
                    </View>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#059669' }}>
                      {kycVerifiedUsers} / {registeredUsers.length}
                    </Text>
                  </View>

                  <View style={styles.horizontalBarTrack}>
                    <View
                      style={[
                        styles.horizontalBarFill,
                        {
                          width: `${Math.round((kycVerifiedUsers / totalUsersForChart) * 100)}%`,
                          backgroundColor: '#059669',
                        },
                      ]}
                    />
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
                    <View style={{ alignItems: 'flex-start' }}>
                      <Text style={{ fontSize: 10.5, color: '#64748b', fontWeight: '700' }}>Active Users</Text>
                      <Text style={{ fontSize: 16, fontWeight: '900', color: '#075665' }}>{activeUserCount}</Text>
                    </View>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={{ fontSize: 10.5, color: '#64748b', fontWeight: '700' }}>New (30 Days)</Text>
                      <Text style={{ fontSize: 16, fontWeight: '900', color: '#d97706' }}>{newUserCount}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 10.5, color: '#64748b', fontWeight: '700' }}>Pending KYC</Text>
                      <Text style={{ fontSize: 16, fontWeight: '900', color: '#ee1c25' }}>{kycPendingUsers}</Text>
                    </View>
                  </View>
                </View>
              </View>
            )}
          </View>
        )}

        {/* KPI / Analytics Cards - 2x2 Clickable Grid with Slate & Emerald */}
        {activeAdminTab === 'users' ? (
          <View style={styles.statsGrid}>
            <TouchableOpacity
              style={[styles.statCardGrid, { borderLeftColor: '#075665' }]}
              onPress={() => setSelectedUserFilter('All')}
              activeOpacity={0.75}
            >
              <Text style={styles.statLabel}>Total Users</Text>
              <Text style={[styles.statValue, { color: '#0f172a' }]}>{totalUserCount}</Text>
              <Text style={styles.statSub}>All Registered ↗</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.statCardGrid, { borderLeftColor: '#059669' }]}
              onPress={() => setSelectedUserFilter('Active')}
              activeOpacity={0.75}
            >
              <Text style={styles.statLabel}>Active Users</Text>
              <Text style={[styles.statValue, { color: '#059669' }]}>{activeUserCount}</Text>
              <Text style={styles.statSub}>In Loan / KYC ↗</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.statCardGrid, { borderLeftColor: '#d97706' }]}
              onPress={() => setSelectedUserFilter('New')}
              activeOpacity={0.75}
            >
              <Text style={styles.statLabel}>New Registrations</Text>
              <Text style={[styles.statValue, { color: '#d97706' }]}>{newUserCount}</Text>
              <Text style={styles.statSub}>Recent 30 Days ↗</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.statCardGrid, { borderLeftColor: '#64748b' }]}
              onPress={() => setSelectedUserFilter('Closed')}
              activeOpacity={0.75}
            >
              <Text style={styles.statLabel}>Closed Users</Text>
              <Text style={[styles.statValue, { color: '#64748b' }]}>{closedUserCount}</Text>
              <Text style={styles.statSub}>Disbursed / Done ↗</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.statsGrid}>
            <TouchableOpacity
              style={[styles.statCardGrid, { borderLeftColor: '#075665' }]}
              onPress={() => {
                setActiveAdminTab('loans');
                setSelectedFilter('All');
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.statLabel}>Applications</Text>
              <Text style={[styles.statValue, { color: '#0f172a' }]}>{applications.length}</Text>
              <Text style={styles.statSub}>₹{(totalVolume / 100000).toFixed(1)}L Total ↗</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.statCardGrid, { borderLeftColor: '#059669' }]}
              onPress={() => {
                setActiveAdminTab('loans');
                setSelectedFilter('Approved');
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.statLabel}>Sanctioned</Text>
              <Text style={[styles.statValue, { color: '#059669' }]}>{approvedCount}</Text>
              <Text style={styles.statSub}>Approved/Disbursed ↗</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.statCardGrid, { borderLeftColor: '#ef4444' }]}
              onPress={() => {
                setActiveAdminTab('loans');
                setSelectedFilter('Documents Pending');
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.statLabel}>Action Req.</Text>
              <Text style={[styles.statValue, { color: '#ef4444' }]}>{pendingCount}</Text>
              <Text style={styles.statSub}>Pending / Review ↗</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.statCardGrid, { borderLeftColor: '#7c3aed' }]}
              onPress={() => {
                setActiveAdminTab('users');
                setSelectedUserFilter('All');
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.statLabel}>Registered</Text>
              <Text style={[styles.statValue, { color: '#7c3aed' }]}>{registeredUsers.length}</Text>
              <Text style={styles.statSub}>Total Users ↗</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Search Bar */}
        <View style={styles.searchWrapper}>
          <Ionicons name="search" size={18} color="#94a3b8" />
          <TextInput
            style={styles.searchInput}
            placeholder={
              activeAdminTab === 'loans'
                ? 'Search by ID, Customer, Loan Type, or Amount...'
                : activeAdminTab === 'insurance'
                  ? 'Search by Request ID, Customer, or Insurance Type...'
                  : activeAdminTab === 'referrals'
                    ? 'Search by Friend, Product, or Mobile...'
                    : 'Search registered users by Name, Mobile, City, or Code...'
            }
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Filters according to active tab */}
        {activeAdminTab === 'loans' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            {['All', 'Top Up Requests', ...ALL_STATUSES].map((status) => {
              const isActive = selectedFilter === status;
              return (
                <TouchableOpacity
                  key={status}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                  onPress={() => setSelectedFilter(status)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                    {status}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {activeAdminTab === 'insurance' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            {['All', ...ALL_INSURANCE_STATUSES].map((status) => {
              const isActive = selectedInsFilter === status;
              return (
                <TouchableOpacity
                  key={status}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                  onPress={() => setSelectedInsFilter(status)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                    {status}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {activeAdminTab === 'referrals' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            {['All', ...ALL_REFERRAL_STATUSES].map((status) => {
              const isActive = selectedRefFilter === status;
              return (
                <TouchableOpacity
                  key={status}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                  onPress={() => setSelectedRefFilter(status)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                    {status}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {activeAdminTab === 'users' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            {['All', 'Active', 'New', 'Closed', 'KYC Verified', 'KYC Pending'].map((cat) => {
              const isActive = selectedUserFilter === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                  onPress={() => setSelectedUserFilter(cat)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Section List Header (Clean, Responsive Single Row - Never Overflows Mobile) */}
        <View style={styles.listHeaderRow}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={styles.listSectionTitle} numberOfLines={1}>
              {activeAdminTab === 'loans'
                ? `Loans (${filteredApps.length})`
                : activeAdminTab === 'insurance'
                  ? `Insurance (${filteredInsuranceApps.length})`
                  : activeAdminTab === 'referrals'
                    ? `Referrals (${filteredReferralLeads.length})`
                    : activeAdminTab === 'messages'
                      ? `Inquiries (${customerMessages.length})`
                      : `Customers (${filteredUsers.length})`}
            </Text>
          </View>
          <View style={styles.listHeaderActions}>
            {activeAdminTab === 'users' && (
              <TouchableOpacity
                onPress={handleOpenCreateCustomerModal}
                style={styles.addCustomerBtn}
                activeOpacity={0.8}
              >
                <Ionicons name="person-add" size={13} color="#ffffff" />
                <Text style={styles.addCustomerBtnText}>+ Add</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => openExportModal('csv')} style={styles.refreshBtn} activeOpacity={0.75}>
              <Ionicons name="download-outline" size={13} color="#075665" />
              <Text style={[styles.refreshBtnText, { color: '#075665' }]}>CSV</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => openExportModal('xls')} style={styles.refreshBtn} activeOpacity={0.75}>
              <Ionicons name="document-text-outline" size={13} color="#166534" />
              <Text style={[styles.refreshBtnText, { color: '#166534' }]}>XLS</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSyncGoogleSheet} style={styles.refreshBtn} activeOpacity={0.75}>
              <Ionicons name="logo-google" size={13} color="#2563eb" />
              <Text style={[styles.refreshBtnText, { color: '#2563eb' }]}>Sheet</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={refreshList} style={styles.refreshBtn} activeOpacity={0.75}>
              <Ionicons name="reload" size={13} color="#059669" />
              <Text style={styles.refreshBtnText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ---------------- 1. LOANS LIST ---------------- */}
        {activeAdminTab === 'loans' && (
          filteredApps.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="file-tray-outline" size={44} color="#94a3b8" />
              <Text style={styles.emptyTitle}>No Loan Applications Found</Text>
              <Text style={styles.emptySubtitle}>Try adjusting your filter or search query</Text>
            </View>
          ) : (
            filteredApps.map((app) => {
              const badge = getStatusBadgeStyle(app.status);
              return (
                <View key={app.id} style={styles.appCard}>
                  {/* Card Header */}
                  <View style={styles.appCardHeader}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.appIdRow}>
                        <Text style={styles.appIdText}>{app.id}</Text>
                        {app.isTopUp && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fef3c7', borderWidth: 1, borderColor: '#fde68a', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1, gap: 3 }}>
                            <Ionicons name="cash" size={10} color="#d97706" />
                            <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#b45309' }}>TOP UP</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.appLoanType}>{app.loanTypeName}</Text>
                    </View>

                    <View style={[styles.statusBadge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
                      <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                        {app.status}
                      </Text>
                    </View>
                  </View>

                  {/* Applicant Info & Loan Amount */}
                  <View style={styles.appDetailsRow}>
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Requested Amount</Text>
                      <Text style={styles.detailAmount}>
                        ₹{app.requestedAmount.toLocaleString('en-IN')}
                      </Text>
                      <Text style={styles.detailSub}>{app.tenureMonths} Months Tenure</Text>
                    </View>

                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Applicant</Text>
                      <Text style={styles.detailValue} numberOfLines={1}>
                        {app.applicantName || 'Customer'}
                      </Text>
                      <Text style={styles.detailSub}>
                        {app.applicantMobile ? `+91 ${app.applicantMobile}` : `Sub: ${app.submissionDate}`}
                      </Text>
                    </View>
                  </View>

                  {/* Remarks & Next Action */}
                  <View style={styles.notesBox}>
                    <Text style={styles.noteTitle}>Next Action:</Text>
                    <Text style={styles.noteText}>{app.nextAction || 'Under Review by Admin'}</Text>
                    {app.remarks && (
                      <Text style={[styles.noteText, { marginTop: 4, color: '#475569' }]}>
                        <Text style={{ fontWeight: '700' }}>Remarks: </Text>
                        {app.remarks}
                      </Text>
                    )}
                  </View>

                  {/* Quick Action Buttons */}
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.contactBtn}
                      onPress={() => handleCallApplicant(app.applicantMobile)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="call-outline" size={13} color="#059669" />
                      <Text style={styles.contactBtnText}>Call</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.contactBtn}
                      onPress={() => handleWhatsAppApplicant(app)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="logo-whatsapp" size={13} color="#16a34a" />
                      <Text style={styles.contactBtnText}>WhatsApp</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.loanDetailViewBtn}
                      onPress={() => {
                        setViewingLoanDetail(app);
                        setActiveLoanDetailTab('loan');
                      }}
                      activeOpacity={0.75}
                    >
                      <Ionicons name="information-circle-outline" size={14} color="#059669" />
                      <Text style={styles.loanDetailViewBtnText}>Full Details</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.viewDocsBtn}
                      onPress={() => handleViewApplicantDocs(app.applicantName, app.applicantMobile, app.documents)}
                      activeOpacity={0.75}
                    >
                      <Ionicons name="document-text-outline" size={13} color="#0284c7" />
                      <Text style={styles.viewDocsBtnText}>Docs</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.manageBtn}
                      onPress={() => handleOpenEdit(app)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="create-outline" size={13} color="#ffffff" />
                      <Text style={styles.manageBtnText}>Update</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )
        )}

        {/* ---------------- 2. INSURANCE REQUESTS LIST ---------------- */}
        {activeAdminTab === 'insurance' && (
          filteredInsuranceApps.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="shield-outline" size={44} color="#94a3b8" />
              <Text style={styles.emptyTitle}>No Insurance Requests Found</Text>
              <Text style={styles.emptySubtitle}>No requests submitted or matching filter</Text>
            </View>
          ) : (
            filteredInsuranceApps.map((ins) => {
              const badge = getInsuranceBadgeStyle(ins.status);
              return (
                <View key={ins.id} style={styles.appCard}>
                  <View style={styles.appCardHeader}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.appIdRow}>
                        <Text style={styles.appIdText}>{ins.id}</Text>
                      </View>
                      <Text style={styles.appLoanType}>
                        {ins.insuranceTypeName || ins.insuranceType}
                      </Text>
                    </View>

                    <View style={[styles.statusBadge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
                      <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                        {ins.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.appDetailsRow}>
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Applicant Name</Text>
                      <Text style={styles.detailValue} numberOfLines={1}>
                        {ins.applicantName || 'Valued Customer'}
                      </Text>
                      <Text style={styles.detailSub}>Mob: {ins.mobile || 'N/A'}</Text>
                    </View>

                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Insurance Category</Text>
                      <Text style={[styles.detailValue, { color: '#0f172a' }]} numberOfLines={1}>
                        {ins.insuranceType?.toUpperCase()}
                      </Text>
                      <Text style={styles.detailSub}>
                        {ins.createdAt ? new Date(ins.createdAt).toLocaleDateString('en-IN') : 'Recent'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.notesBox}>
                    <Text style={styles.noteTitle}>Customer Next Action:</Text>
                    <Text style={styles.noteText}>{ins.nextAction || 'Advisor will share quotes shortly'}</Text>
                    {ins.remarks && (
                      <Text style={[styles.noteText, { marginTop: 4, color: '#475569' }]}>
                        <Text style={{ fontWeight: '700' }}>Remarks: </Text>
                        {ins.remarks}
                      </Text>
                    )}
                  </View>

                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.contactBtn}
                      onPress={() => handleCallApplicant(ins.mobile)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="call-outline" size={14} color="#059669" />
                      <Text style={styles.contactBtnText}>Call</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.contactBtn}
                      onPress={() => {
                        const cleanMob = ins.mobile ? ins.mobile.replace(/\D/g, '').slice(-10) : '';
                        const msg = encodeURIComponent(
                          `Hello, this is Loan Point Insurance Advisor regarding your enquiry (${ins.id}).`
                        );
                        Linking.openURL(`https://wa.me/91${cleanMob}?text=${msg}`).catch(() => { });
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="logo-whatsapp" size={14} color="#16a34a" />
                      <Text style={styles.contactBtnText}>WhatsApp</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.viewDocsBtn}
                      onPress={() => handleViewApplicantDocs(ins.applicantName, ins.mobile)}
                      activeOpacity={0.75}
                    >
                      <Ionicons name="document-text-outline" size={14} color="#0284c7" />
                      <Text style={styles.viewDocsBtnText}>Docs</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.manageBtn}
                      onPress={() => handleOpenInsEdit(ins)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="create-outline" size={15} color="#ffffff" />
                      <Text style={styles.manageBtnText}>Update</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )
        )}

        {/* ---------------- 3. REFERRALS LIST ---------------- */}
        {activeAdminTab === 'referrals' && (
          filteredReferralLeads.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="gift-outline" size={44} color="#94a3b8" />
              <Text style={styles.emptyTitle}>No Referral Leads Found</Text>
              <Text style={styles.emptySubtitle}>No referral entries recorded yet</Text>
            </View>
          ) : (
            filteredReferralLeads.map((ref) => {
              const badge = getReferralBadgeStyle(ref.status);
              return (
                <View key={ref.id} style={styles.appCard}>
                  <View style={styles.appCardHeader}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.appIdRow}>
                        <Text style={styles.appIdText}>{ref.id}</Text>
                      </View>
                      <Text style={styles.appLoanType}>{ref.friendName}</Text>
                    </View>

                    <View style={[styles.statusBadge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
                      <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                        {ref.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.appDetailsRow}>
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Product & Details</Text>
                      <Text style={styles.detailValue} numberOfLines={1}>
                        {ref.loanProduct || 'Loan'}{ref.city ? ` • ${ref.city}` : ''}
                      </Text>
                      <Text style={styles.detailSub}>Friend Mob: {ref.friendMobile}</Text>
                    </View>

                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Referrer Mobile / Payout</Text>
                      <Text style={[styles.detailValue, { color: '#059669' }]} numberOfLines={1}>
                        ₹{ref.payoutAmount || 0} ({ref.payoutStatus || 'Pending'})
                      </Text>
                      <Text style={styles.detailSub}>By: {ref.referrerMobile}</Text>
                    </View>
                  </View>

                  {ref.remarks || ref.nextAction ? (
                    <View style={styles.notesBox}>
                      {ref.nextAction ? <Text style={styles.noteText}><Text style={{ fontWeight: '700' }}>Next Action: </Text>{ref.nextAction}</Text> : null}
                      {ref.remarks ? <Text style={[styles.noteText, { marginTop: 2 }]}><Text style={{ fontWeight: '700' }}>Remarks: </Text>{ref.remarks}</Text> : null}
                    </View>
                  ) : null}

                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.contactBtn}
                      onPress={() => handleCallApplicant(ref.friendMobile)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="call-outline" size={14} color="#059669" />
                      <Text style={styles.contactBtnText}>Call Friend</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.manageBtn}
                      onPress={() => handleOpenRefEdit(ref)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="create-outline" size={15} color="#ffffff" />
                      <Text style={styles.manageBtnText}>Update</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.manageBtn, { backgroundColor: '#fee2e2', borderColor: '#fca5a5', borderWidth: 1 }]}
                      onPress={() => handleDeleteReferral(ref)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="trash-outline" size={15} color="#dc2626" />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )
        )}

        {/* ---------------- 4. REGISTERED CUSTOMERS LIST ---------------- */}
        {activeAdminTab === 'users' && (
          filteredUsers.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={44} color="#94a3b8" />
              <Text style={styles.emptyTitle}>No Registered Users Found</Text>
              <Text style={styles.emptySubtitle}>Adjust your filter or search query</Text>
            </View>
          ) : (
            filteredUsers.map((u) => {
              const docCount = u.documents?.length || 0;
              const formattedDate = u.createdAt
                ? new Date(u.createdAt).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })
                : u.memberSince || 'Registered';

              return (
                <TouchableOpacity
                  key={u.id}
                  style={styles.appCard}
                  onPress={() => handleOpenUserDetail(u)}
                  activeOpacity={0.9}
                >
                  <View style={styles.appCardHeader}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                        <Text style={styles.userCardName}>{u.name || 'Valued Customer'}</Text>
                        <Text style={styles.userRegistrationDateBadge}>• {formattedDate}</Text>
                      </View>
                      <Text style={styles.userCardMobile}>+91 {u.mobile}</Text>
                    </View>
                    <View
                      style={[
                        styles.kycStatusBadge,
                        {
                          backgroundColor: u.isKycCompleted ? '#ecfdf5' : '#fef3c7',
                          borderColor: u.isKycCompleted ? '#86efac' : '#fde68a',
                        },
                      ]}
                    >
                      <Ionicons
                        name={u.isKycCompleted ? 'checkmark-circle' : 'time'}
                        size={12}
                        color={u.isKycCompleted ? '#15803d' : '#b45309'}
                      />
                      <Text
                        style={[
                          styles.kycStatusText,
                          { color: u.isKycCompleted ? '#15803d' : '#b45309' },
                        ]}
                      >
                        {u.isKycCompleted ? 'KYC Verified' : 'KYC Pending'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.appDetailsRow}>
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Email / City</Text>
                      <Text style={styles.detailValue} numberOfLines={1}>
                        {u.email || 'N/A'}
                      </Text>
                      <Text style={styles.detailSub}>{u.city || 'Not specified'}</Text>
                    </View>

                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Income / Ref Code</Text>
                      <Text style={styles.detailValue}>
                        {u.monthlyIncome ? `₹${u.monthlyIncome.toLocaleString('en-IN')}/m` : 'Not stated'}
                      </Text>
                      <Text style={styles.detailSub}>Ref: {u.referralCode || 'N/A'}</Text>
                    </View>
                  </View>

                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.contactBtn}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        handleCallApplicant(u.mobile);
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="call-outline" size={14} color="#059669" />
                      <Text style={styles.contactBtnText}>Call</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.contactBtn}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        const cleanMob = u.mobile.replace(/\D/g, '').slice(-10);
                        const msg = encodeURIComponent(`Hello ${u.name || 'Customer'}, this is Loan Point Admin.`);
                        Linking.openURL(`https://wa.me/91${cleanMob}?text=${msg}`).catch(() => { });
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="logo-whatsapp" size={14} color="#16a34a" />
                      <Text style={styles.contactBtnText}>WhatsApp</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.manageBtn, { backgroundColor: '#0f172a' }]}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        handleOpenUserDetail(u);
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="person" size={14} color="#ffffff" />
                      <Text style={styles.manageBtnText}>View Profile</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            })
          )
        )}

        {/* ---------------- 5. CUSTOMER INBOX MESSAGES TAB ---------------- */}
        {activeAdminTab === 'messages' && (
          customerMessages.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="chatbubbles-outline" size={44} color="#94a3b8" />
              <Text style={styles.emptyTitle}>No Inquiries Received Yet</Text>
              <Text style={styles.emptySubtitle}>Customer messages and questions sent from the app will appear here.</Text>
            </View>
          ) : (
            customerMessages.map((msg) => (
              <View key={msg.id} style={styles.inboxCard}>
                <View style={styles.inboxCardHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.inboxUserRow}>
                      <Ionicons name="person-circle" size={18} color="#059669" />
                      <Text style={styles.inboxUserName}>{msg.userName || 'Customer'}</Text>
                      {msg.userMobile && (
                        <Text style={styles.inboxUserMobile}>+91 {msg.userMobile}</Text>
                      )}
                    </View>
                    <Text style={styles.inboxTitle}>{msg.title}</Text>
                  </View>
                  <Text style={styles.inboxTime}>{new Date(msg.timestamp).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
                </View>

                <View style={styles.inboxBody}>
                  <Text style={styles.inboxMessageText}>{msg.message}</Text>
                </View>

                <View style={styles.inboxActionRow}>
                  {msg.userMobile && (
                    <TouchableOpacity
                      style={styles.contactBtn}
                      onPress={() => handleCallApplicant(msg.userMobile)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="call-outline" size={14} color="#059669" />
                      <Text style={styles.contactBtnText}>Call</Text>
                    </TouchableOpacity>
                  )}

                  {msg.userMobile && (
                    <TouchableOpacity
                      style={styles.contactBtn}
                      onPress={() => {
                        const cleanMob = (msg.userMobile || '').replace(/\D/g, '').slice(-10);
                        const replyMsg = encodeURIComponent(`Hello ${msg.userName || 'Customer'}, regarding your query: "${msg.title}"`);
                        Linking.openURL(`https://wa.me/91${cleanMob}?text=${replyMsg}`).catch(() => { });
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="logo-whatsapp" size={14} color="#16a34a" />
                      <Text style={styles.contactBtnText}>WhatsApp</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[styles.manageBtn, { backgroundColor: '#0f172a' }]}
                    onPress={() => {
                      setNotificationTargetUser({
                        id: msg.userId || 'unknown',
                        name: msg.userName || 'Customer',
                        mobile: msg.userMobile || '',
                        email: '',
                        city: '',
                        employmentType: 'Salaried',
                        monthlyIncome: 0,
                        aadhaarLinked: false,
                        memberSince: new Date().getFullYear().toString(),
                        referralCode: '',
                        createdAt: new Date().toISOString(),
                      });
                      setNotifTitle(`Re: ${msg.title}`);
                      setNotifMessage('');
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="paper-plane" size={13} color="#ffffff" />
                    <Text style={styles.manageBtnText}>Direct Reply</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )
        )}
      </ScrollView>

      {/* ---------------- LOAN STATUS UPDATE MODAL ---------------- */}
      {editingApp && (
        <Modal
          visible={true}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setEditingApp(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>Update Loan Status</Text>
                  <Text style={styles.modalSub}>{editingApp.id} • {editingApp.loanTypeName}</Text>
                </View>
                <TouchableOpacity onPress={() => setEditingApp(null)} style={styles.closeBtn}>
                  <Ionicons name="close" size={22} color="#64748b" />
                </TouchableOpacity>
              </View>

              {saveSuccessMsg && (
                <View style={styles.modalSuccessBanner}>
                  <Ionicons name="checkmark-circle" size={18} color="#15803d" />
                  <Text style={styles.modalSuccessText}>{saveSuccessMsg}</Text>
                </View>
              )}

              <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
                <Text style={styles.inputGroupLabel}>Select Next Stage / Status:</Text>
                <View style={styles.statusGrid}>
                  {ALL_STATUSES.map((st) => {
                    const isSelected = newStatus === st;
                    return (
                      <TouchableOpacity
                        key={st}
                        style={[styles.statusOptionPill, isSelected && styles.statusOptionPillActive]}
                        onPress={() => setNewStatus(st)}
                        activeOpacity={0.7}
                      >
                        {isSelected && (
                          <Ionicons name="checkmark" size={13} color="#ffffff" style={{ marginRight: 4 }} />
                        )}
                        <Text style={[styles.statusOptionText, isSelected && styles.statusOptionTextActive]}>
                          {st}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.inputGroupLabel}>Customer Next Action Instruction:</Text>
                <TextInput
                  style={styles.modalInput}
                  value={nextActionNote}
                  onChangeText={setNextActionNote}
                  placeholder="e.g. Bank technical inspection scheduled for Friday..."
                  placeholderTextColor="#94a3b8"
                  multiline
                  numberOfLines={2}
                />

                <Text style={styles.inputGroupLabel}>Admin Remarks / Underwriting Notes:</Text>
                <TextInput
                  style={styles.modalInput}
                  value={adminRemarks}
                  onChangeText={setAdminRemarks}
                  placeholder="e.g. Sanctioned at 10.75% p.a. Awaiting NACH mandate sign-off."
                  placeholderTextColor="#94a3b8"
                  multiline
                  numberOfLines={2}
                />
              </ScrollView>

              <View style={styles.modalBtnRow}>
                <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setEditingApp(null)}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalSaveBtn, isSavingLoan && { opacity: 0.8 }]}
                  onPress={handleSaveStatus}
                  disabled={isSavingLoan}
                  activeOpacity={0.85}
                >
                  {isSavingLoan ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <>
                      <Ionicons name="save-outline" size={16} color="#ffffff" />
                      <Text style={styles.modalSaveText}>Save Changes</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* ---------------- COMPREHENSIVE LOAN & USER PROFILE DETAILS MODAL ---------------- */}
      {viewingLoanDetail && (
        <Modal
          visible={true}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setViewingLoanDetail(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { maxHeight: '92%', height: '92%' }]}>
              {/* Modal Header */}
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={styles.loanDetailTypeIcon}>
                      <Ionicons name="document-text" size={16} color="#059669" />
                    </View>
                    <Text style={styles.modalTitle} numberOfLines={1}>
                      {viewingLoanDetail.loanTypeName}
                    </Text>
                  </View>
                  <Text style={styles.modalSub} numberOfLines={1}>
                    ID: {viewingLoanDetail.id} • {viewingLoanDetail.applicantName || 'Applicant'}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => setViewingLoanDetail(null)}
                  style={styles.closeBtn}
                >
                  <Ionicons name="close" size={22} color="#64748b" />
                </TouchableOpacity>
              </View>

              {/* Segmented Detail Tabs */}
              <View style={styles.modalSubTabsRow}>
                <TouchableOpacity
                  style={[styles.modalSubTabBtn, activeLoanDetailTab === 'loan' && styles.modalSubTabBtnActive]}
                  onPress={() => setActiveLoanDetailTab('loan')}
                >
                  <Ionicons name="cash-outline" size={13} color={activeLoanDetailTab === 'loan' ? '#0f172a' : '#64748b'} />
                  <Text style={[styles.modalSubTabText, activeLoanDetailTab === 'loan' && styles.modalSubTabTextActive]}>
                    Loan Summary
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalSubTabBtn, activeLoanDetailTab === 'user' && styles.modalSubTabBtnActive]}
                  onPress={() => setActiveLoanDetailTab('user')}
                >
                  <Ionicons name="person-outline" size={13} color={activeLoanDetailTab === 'user' ? '#0f172a' : '#64748b'} />
                  <Text style={[styles.modalSubTabText, activeLoanDetailTab === 'user' && styles.modalSubTabTextActive]}>
                    User Profile ({viewingLoanDetail.applicantProfile ? 'Live DB' : 'Basic'})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalSubTabBtn, activeLoanDetailTab === 'property_asset' && styles.modalSubTabBtnActive]}
                  onPress={() => setActiveLoanDetailTab('property_asset')}
                >
                  <Ionicons name="layers-outline" size={13} color={activeLoanDetailTab === 'property_asset' ? '#0f172a' : '#64748b'} />
                  <Text style={[styles.modalSubTabText, activeLoanDetailTab === 'property_asset' && styles.modalSubTabTextActive]}>
                    Asset / Collateral
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalSubTabBtn, activeLoanDetailTab === 'documents' && styles.modalSubTabBtnActive]}
                  onPress={() => setActiveLoanDetailTab('documents')}
                >
                  <Ionicons name="folder-open-outline" size={13} color={activeLoanDetailTab === 'documents' ? '#0f172a' : '#64748b'} />
                  <Text style={[styles.modalSubTabText, activeLoanDetailTab === 'documents' && styles.modalSubTabTextActive]}>
                    Docs ({viewingLoanDetail.documents?.length || 0})
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Scrollable Content Body */}
              <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1, paddingVertical: 10 }}>
                {/* 1. LOAN APPLICATION TAB */}
                {activeLoanDetailTab === 'loan' && (
                  <View style={{ gap: 10 }}>
                    <View style={styles.detailSectionBox}>
                      <Text style={styles.detailSectionHeader}>Application Details</Text>
                      <View style={styles.detailGridTwoCol}>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Requested Amount</Text>
                          <Text style={styles.detailGridFieldValueHighlight}>
                            ₹{viewingLoanDetail.requestedAmount?.toLocaleString('en-IN')}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Tenure</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.tenureMonths} Months
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Application Status</Text>
                          <View style={{ alignSelf: 'flex-start', marginTop: 3 }}>
                            <View style={[styles.statusBadge, {
                              backgroundColor: getStatusBadgeStyle(viewingLoanDetail.status).bg,
                              borderColor: getStatusBadgeStyle(viewingLoanDetail.status).border,
                            }]}>
                              <Text style={[styles.statusBadgeText, { color: getStatusBadgeStyle(viewingLoanDetail.status).text }]}>
                                {viewingLoanDetail.status}
                              </Text>
                            </View>
                          </View>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Submission Date</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.submissionDate || 'Recently'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Assigned Bank</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.bankName || 'Not Assigned'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Last Status Update</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.statusUpdatedDate || 'Recently'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Next Action & Admin Notes Box */}
                    <View style={styles.detailSectionBox}>
                      <Text style={styles.detailSectionHeader}>Underwriting & Next Steps</Text>
                      <View style={{ gap: 6 }}>
                        <Text style={styles.detailGridFieldLabel}>Customer Next Action Instruction:</Text>
                        <Text style={styles.detailBoxNoteText}>
                          {viewingLoanDetail.nextAction || 'Under Review by Admin Team'}
                        </Text>
                        <Text style={[styles.detailGridFieldLabel, { marginTop: 4 }]}>Admin Remarks:</Text>
                        <Text style={styles.detailBoxNoteText}>
                          {viewingLoanDetail.remarks || 'No specific underwriting remarks recorded.'}
                        </Text>
                      </View>
                    </View>

                    {/* Quick Call / WhatsApp / Update Action Banner */}
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                      <TouchableOpacity
                        style={[styles.contactBtn, { flex: 1, justifyContent: 'center' }]}
                        onPress={() => handleCallApplicant(viewingLoanDetail.applicantMobile)}
                      >
                        <Ionicons name="call" size={14} color="#059669" />
                        <Text style={styles.contactBtnText}>Call</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.contactBtn, { flex: 1, justifyContent: 'center' }]}
                        onPress={() => handleWhatsAppApplicant(viewingLoanDetail)}
                      >
                        <Ionicons name="logo-whatsapp" size={14} color="#16a34a" />
                        <Text style={styles.contactBtnText}>WhatsApp</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.manageBtn, { flex: 1 }]}
                        onPress={() => {
                          const appToEdit = viewingLoanDetail;
                          setViewingLoanDetail(null);
                          handleOpenEdit(appToEdit);
                        }}
                      >
                        <Ionicons name="create" size={14} color="#ffffff" />
                        <Text style={styles.manageBtnText}>Update</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {/* 2. USER PROFILE TAB (FROM DATABASE USERS TABLE) */}
                {activeLoanDetailTab === 'user' && (
                  <View style={{ gap: 10 }}>
                    {/* Basic Identity & Contact */}
                    <View style={styles.detailSectionBox}>
                      <Text style={styles.detailSectionHeader}>Personal & Identity (Users DB)</Text>
                      <View style={styles.detailGridTwoCol}>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Full Name</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.name || viewingLoanDetail.applicantName || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Mobile Number</Text>
                          <Text style={styles.detailGridFieldValueHighlight}>
                            +91 {viewingLoanDetail.applicantProfile?.mobile || viewingLoanDetail.applicantMobile || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Email Address</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.email || 'Not Provided'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>City / Location</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.city || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Date of Birth (DOB)</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.dob || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>KYC Status</Text>
                          <Text style={[styles.detailGridFieldValue, { color: viewingLoanDetail.applicantProfile?.isKycCompleted ? '#16a34a' : '#d97706', fontWeight: '800' }]}>
                            {viewingLoanDetail.applicantProfile?.isKycCompleted ? '✓ KYC Completed' : 'Pending Verification'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>PAN Number</Text>
                          <Text style={[styles.detailGridFieldValue, { letterSpacing: 1 }]}>
                            {viewingLoanDetail.applicantProfile?.panNumber || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Aadhaar Number</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.aadhaarNumber
                              ? `XXXX-XXXX-${viewingLoanDetail.applicantProfile.aadhaarNumber.slice(-4)}`
                              : viewingLoanDetail.applicantProfile?.aadhaarLastFour
                                ? `XXXX-XXXX-${viewingLoanDetail.applicantProfile.aadhaarLastFour}`
                                : '—'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Employment & Financials */}
                    <View style={styles.detailSectionBox}>
                      <Text style={styles.detailSectionHeader}>Employment & Income Profile</Text>
                      <View style={styles.detailGridTwoCol}>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Employment Type</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.employmentType || 'Salaried'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Monthly Income</Text>
                          <Text style={styles.detailGridFieldValueHighlight}>
                            {viewingLoanDetail.applicantProfile?.monthlyIncome
                              ? `₹${Number(viewingLoanDetail.applicantProfile.monthlyIncome).toLocaleString('en-IN')}`
                              : '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Company / Employer</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.companyName || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Work Experience</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.workExperience || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Salary Bank</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.salaryBank || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>CIBIL Score Band</Text>
                          <Text style={[styles.detailGridFieldValue, { color: '#0284c7' }]}>
                            {viewingLoanDetail.applicantProfile?.cibilScoreRange || 'Not Assessed'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Credit Card Holder</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.hasCreditCard || 'No'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Existing Total EMIs</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.existingEmi ? `₹${viewingLoanDetail.applicantProfile.existingEmi}` : 'None reported'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Referral Tracking */}
                    <View style={styles.detailSectionBox}>
                      <Text style={styles.detailSectionHeader}>Referral & Network Attribution</Text>
                      <View style={styles.detailGridTwoCol}>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>User's Referral Code</Text>
                          <Text style={[styles.detailGridFieldValueHighlight, { color: '#78350f' }]}>
                            {viewingLoanDetail.applicantProfile?.referralCode || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Referred By Code</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.referredBy || 'Organic (Direct Sign-up)'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                )}

                {/* 3. ASSET / COLLATERAL / PRODUCT SPECIFIC TAB */}
                {activeLoanDetailTab === 'property_asset' && (
                  <View style={{ gap: 10 }}>
                    {/* Business Profile */}
                    <View style={styles.detailSectionBox}>
                      <Text style={styles.detailSectionHeader}>Business / MSME Profile</Text>
                      <View style={styles.detailGridTwoCol}>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Business Constitution</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.businessConstitution || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Annual Turnover</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.annualTurnover ? `₹${viewingLoanDetail.applicantProfile.annualTurnover}` : '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>GST Registered</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.isGstRegistered || 'No'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>GSTIN</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.gstin || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Udyam Number</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.udyamRegNumber || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Business Vintage</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.businessVintage || '—'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Property / LAP Profile */}
                    <View style={styles.detailSectionBox}>
                      <Text style={styles.detailSectionHeader}>Property / Real Estate Collateral</Text>
                      <View style={styles.detailGridTwoCol}>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Property Type</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.propertyType || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Estimated Valuation</Text>
                          <Text style={styles.detailGridFieldValueHighlight}>
                            {viewingLoanDetail.applicantProfile?.marketValuation || viewingLoanDetail.applicantProfile?.estPropertyValue ? `₹${viewingLoanDetail.applicantProfile.marketValuation || viewingLoanDetail.applicantProfile.estPropertyValue}` : '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Property Location</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.propertyLocation || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Existing Loan on Property</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.hasExistingLoanOnProperty || 'No'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Vehicle / Car Loan Profile */}
                    <View style={styles.detailSectionBox}>
                      <Text style={styles.detailSectionHeader}>Vehicle / Car Loan Profile</Text>
                      <View style={styles.detailGridTwoCol}>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Make & Model</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.carMakeModel || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Condition</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.carCondition || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>On-Road Price</Text>
                          <Text style={styles.detailGridFieldValueHighlight}>
                            {viewingLoanDetail.applicantProfile?.carOnRoadPrice ? `₹${viewingLoanDetail.applicantProfile.carOnRoadPrice}` : '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Down Payment</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.carDownPayment ? `₹${viewingLoanDetail.applicantProfile.carDownPayment}` : '—'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Agriculture & Education Profile */}
                    <View style={styles.detailSectionBox}>
                      <Text style={styles.detailSectionHeader}>Agriculture & Education Extra Data</Text>
                      <View style={styles.detailGridTwoCol}>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Agri Land (Acres)</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.landHoldingAcres || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>KCC Card Holder</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.hasKccCard || 'No'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Education Destination</Text>
                          <Text style={styles.detailGridFieldValue}>
                            {viewingLoanDetail.applicantProfile?.studyDestination || '—'}
                          </Text>
                        </View>
                        <View style={styles.detailGridField}>
                          <Text style={styles.detailGridFieldLabel}>Total Course Cost</Text>
                          <Text style={styles.detailGridFieldValueHighlight}>
                            {viewingLoanDetail.applicantProfile?.totalCourseCost ? `₹${viewingLoanDetail.applicantProfile.totalCourseCost}` : '—'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                )}

                {/* 4. DOCUMENTS TAB */}
                {activeLoanDetailTab === 'documents' && (
                  <View style={{ gap: 10 }}>
                    <View style={styles.detailSectionBox}>
                      <Text style={styles.detailSectionHeader}>Applicant Uploaded Documents</Text>
                      {(!viewingLoanDetail.documents || viewingLoanDetail.documents.length === 0) ? (
                        <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                          <Ionicons name="folder-open-outline" size={36} color="#94a3b8" />
                          <Text style={{ fontSize: 13, color: '#64748b', marginTop: 6, fontWeight: '600' }}>
                            No documents attached to this profile or application.
                          </Text>
                        </View>
                      ) : (
                        <View style={{ gap: 8, marginTop: 4 }}>
                          {viewingLoanDetail.documents.map((doc, idx) => (
                            <TouchableOpacity
                              key={doc.id || idx}
                              style={styles.docViewerRow}
                              onPress={() => handleOpenDocFile(doc)}
                              activeOpacity={0.75}
                            >
                              <View style={styles.docViewerIconBadge}>
                                <Ionicons name="document-text" size={18} color="#059669" />
                              </View>
                              <View style={{ flex: 1, minWidth: 0 }}>
                                <Text style={styles.docViewerTitle} numberOfLines={1}>
                                  {doc.name || `Document #${idx + 1}`}
                                </Text>
                                <Text style={styles.docViewerSub}>
                                  {doc.uploadDate || 'Uploaded'} • {doc.status || 'Submitted'}
                                </Text>
                              </View>
                              <Ionicons name="eye-outline" size={20} color="#0284c7" />
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                    </View>
                  </View>
                )}
              </ScrollView>

              {/* Modal Footer Close Button */}
              <View style={{ paddingTop: 10, borderTopWidth: 1, borderColor: '#e2e8f0' }}>
                <TouchableOpacity
                  style={[styles.modalCancelBtn, { width: '100%' }]}
                  onPress={() => setViewingLoanDetail(null)}
                >
                  <Text style={styles.modalCancelText}>Close Details</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* ---------------- INSURANCE STATUS UPDATE MODAL ---------------- */}
      {editingInsApp && (
        <Modal
          visible={true}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setEditingInsApp(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>Update Insurance Request</Text>
                  <Text style={styles.modalSub}>
                    {editingInsApp.id} • {editingInsApp.insuranceTypeName || editingInsApp.insuranceType}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setEditingInsApp(null)} style={styles.closeBtn}>
                  <Ionicons name="close" size={22} color="#64748b" />
                </TouchableOpacity>
              </View>

              {insSaveSuccessMsg && (
                <View style={styles.modalSuccessBanner}>
                  <Ionicons name="checkmark-circle" size={18} color="#15803d" />
                  <Text style={styles.modalSuccessText}>{insSaveSuccessMsg}</Text>
                </View>
              )}

              <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
                <Text style={styles.inputGroupLabel}>Select Status:</Text>
                <View style={styles.statusGrid}>
                  {ALL_INSURANCE_STATUSES.map((st) => {
                    const isSelected = newInsStatus === st;
                    return (
                      <TouchableOpacity
                        key={st}
                        style={[styles.statusOptionPill, isSelected && styles.statusOptionPillActive]}
                        onPress={() => setNewInsStatus(st)}
                        activeOpacity={0.7}
                      >
                        {isSelected && (
                          <Ionicons name="checkmark" size={13} color="#ffffff" style={{ marginRight: 4 }} />
                        )}
                        <Text style={[styles.statusOptionText, isSelected && styles.statusOptionTextActive]}>
                          {st}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.inputGroupLabel}>Customer Next Action Instruction:</Text>
                <TextInput
                  style={styles.modalInput}
                  value={nextInsActionNote}
                  onChangeText={setNextInsActionNote}
                  placeholder="e.g. Policy quote comparison sent via WhatsApp..."
                  placeholderTextColor="#94a3b8"
                  multiline
                  numberOfLines={2}
                />

                <Text style={styles.inputGroupLabel}>Admin Remarks / Notes:</Text>
                <TextInput
                  style={styles.modalInput}
                  value={adminInsRemarks}
                  onChangeText={setAdminInsRemarks}
                  placeholder="e.g. Verified previous policy NCB 20%. Quote shared."
                  placeholderTextColor="#94a3b8"
                  multiline
                  numberOfLines={2}
                />
              </ScrollView>

              <View style={styles.modalBtnRow}>
                <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setEditingInsApp(null)}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalSaveBtn, isSavingIns && { opacity: 0.8 }]}
                  onPress={handleSaveInsStatus}
                  disabled={isSavingIns}
                  activeOpacity={0.85}
                >
                  {isSavingIns ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <>
                      <Ionicons name="save-outline" size={16} color="#ffffff" />
                      <Text style={styles.modalSaveText}>Save Changes</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* ---------------- REFERRAL STATUS UPDATE MODAL ---------------- */}
      {editingRefLead && (
        <Modal
          visible={true}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setEditingRefLead(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>Update Referral Lead</Text>
                  <Text style={styles.modalSub}>{editingRefLead.id} • {editingRefLead.friendName}</Text>
                </View>
                <TouchableOpacity onPress={() => setEditingRefLead(null)} style={styles.closeBtn}>
                  <Ionicons name="close" size={22} color="#64748b" />
                </TouchableOpacity>
              </View>

              {refSaveSuccessMsg && (
                <View style={styles.modalSuccessBanner}>
                  <Ionicons name="checkmark-circle" size={18} color="#15803d" />
                  <Text style={styles.modalSuccessText}>{refSaveSuccessMsg}</Text>
                </View>
              )}

              <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
                <Text style={styles.inputGroupLabel}>Select Status:</Text>
                <View style={styles.statusGrid}>
                  {ALL_REFERRAL_STATUSES.map((st) => {
                    const isSelected = newRefStatus === st;
                    return (
                      <TouchableOpacity
                        key={st}
                        style={[styles.statusOptionPill, isSelected && styles.statusOptionPillActive]}
                        onPress={() => setNewRefStatus(st)}
                        activeOpacity={0.7}
                      >
                        {isSelected && (
                          <Ionicons name="checkmark" size={13} color="#ffffff" style={{ marginRight: 4 }} />
                        )}
                        <Text style={[styles.statusOptionText, isSelected && styles.statusOptionTextActive]}>
                          {st}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.inputGroupLabel}>Commission / Payout Amount (₹):</Text>
                <TextInput
                  style={styles.modalInput}
                  value={refPayoutAmount}
                  onChangeText={setRefPayoutAmount}
                  placeholder="e.g. 5000"
                  placeholderTextColor="#94a3b8"
                  keyboardType="numeric"
                />

                <Text style={styles.inputGroupLabel}>Payout Status:</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  {['Pending', 'Approved', 'Paid'].map((ps) => {
                    const isSelected = refPayoutStatus === ps;
                    return (
                      <TouchableOpacity
                        key={ps}
                        style={[styles.statusOptionPill, isSelected && styles.statusOptionPillActive]}
                        onPress={() => setRefPayoutStatus(ps)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.statusOptionText, isSelected && styles.statusOptionTextActive]}>
                          {ps}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.inputGroupLabel}>Next Action Instruction:</Text>
                <TextInput
                  style={styles.modalInput}
                  value={nextRefActionNote}
                  onChangeText={setNextRefActionNote}
                  placeholder="e.g. Loan file logged with bank. Payout on disbursement."
                  placeholderTextColor="#94a3b8"
                  multiline
                  numberOfLines={2}
                />

                <Text style={styles.inputGroupLabel}>Admin Remarks:</Text>
                <TextInput
                  style={styles.modalInput}
                  value={adminRefRemarks}
                  onChangeText={setAdminRefRemarks}
                  placeholder="Internal audit notes..."
                  placeholderTextColor="#94a3b8"
                  multiline
                  numberOfLines={2}
                />
              </ScrollView>

              <View style={styles.modalBtnRow}>
                <TouchableOpacity
                  style={[styles.modalCancelBtn, { backgroundColor: '#fee2e2', borderColor: '#fca5a5' }]}
                  onPress={() => {
                    const lead = editingRefLead;
                    if (lead) handleDeleteReferral(lead);
                  }}
                  activeOpacity={0.7}
                >
                  <Ionicons name="trash-outline" size={14} color="#dc2626" style={{ marginRight: 4 }} />
                  <Text style={[styles.modalCancelText, { color: '#dc2626' }]}>Delete</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setEditingRefLead(null)}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalSaveBtn, isSavingRef && { opacity: 0.8 }]}
                  onPress={handleSaveRefStatus}
                  disabled={isSavingRef}
                  activeOpacity={0.85}
                >
                  {isSavingRef ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <>
                      <Ionicons name="save-outline" size={16} color="#ffffff" />
                      <Text style={styles.modalSaveText}>Save Changes</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* ---------------- DOCUMENT VIEWER MODAL ---------------- */}
      {viewingDocsUser && (
        <Modal
          visible={true}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setViewingDocsUser(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { maxHeight: '85%' }]}>
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>Applicant Uploaded Documents</Text>
                  <Text style={styles.modalSub}>
                    {viewingDocsUser.name} • {viewingDocsUser.mobile}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setViewingDocsUser(null)} style={styles.closeBtn}>
                  <Ionicons name="close" size={22} color="#64748b" />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
                {viewingDocsUser.documents.map((doc, idx) => (
                  <View key={doc.id || idx} style={styles.docItemCard}>
                    <View style={styles.docItemIconWrap}>
                      <Ionicons
                        name={
                          doc.fileType?.includes('pdf') || doc.mimeType?.includes('pdf')
                            ? 'document-text'
                            : 'image'
                        }
                        size={22}
                        color={doc.fileType?.includes('pdf') ? '#ef4444' : '#0284c7'}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.docItemTitle} numberOfLines={1}>
                        {doc.name || 'Document'}
                      </Text>
                      <Text style={styles.docItemSub}>
                        {doc.category || 'KYC'} • {doc.uploadDate || 'Uploaded'}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <TouchableOpacity
                        style={styles.docItemOpenBtn}
                        onPress={() => handleOpenDocFile(doc)}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="eye" size={14} color="#ffffff" />
                        <Text style={styles.docItemOpenBtnText}>View</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.docItemOpenBtn, { backgroundColor: '#fee2e2', borderWidth: 1, borderColor: '#fca5a5' }]}
                        onPress={() => {
                          const matchedUser = registeredUsers.find(
                            (u) => (u.mobile || '').replace(/\D/g, '').slice(-10) === (viewingDocsUser.mobile || '').replace(/\D/g, '').slice(-10)
                          );
                          if (matchedUser) {
                            handleDeleteCustomerDoc(doc, matchedUser);
                          } else {
                            const fallbackUser: UserProfile = {
                              id: viewingDocsUser.mobile,
                              name: viewingDocsUser.name || 'Customer',
                              mobile: viewingDocsUser.mobile,
                              email: '',
                              city: '',
                              employmentType: 'Salaried',
                              monthlyIncome: 0,
                              panNumber: '',
                              aadhaarNumber: '',
                              aadhaarLinked: false,
                              memberSince: 'Recently',
                              referralCode: 'LP' + viewingDocsUser.mobile.slice(-4),
                              documents: viewingDocsUser.documents,
                            };
                            handleDeleteCustomerDoc(doc, fallbackUser);
                          }
                        }}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="trash" size={13} color="#dc2626" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}

      {/* ---------------- IMAGE PREVIEW FULL MODAL ---------------- */}
      {selectedDocPreview && (
        <Modal
          visible={true}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setSelectedDocPreview(null)}
        >
          <View style={styles.imageModalOverlay}>
            <View style={styles.imageModalHeader}>
              <Text style={styles.imageModalTitle} numberOfLines={1}>
                {selectedDocPreview.name}
              </Text>
              <TouchableOpacity onPress={() => setSelectedDocPreview(null)} style={styles.closeBtn}>
                <Ionicons name="close" size={26} color="#ffffff" />
              </TouchableOpacity>
            </View>

            <View style={styles.imageModalBody}>
              {selectedDocPreview.fileUri ? (
                <Image
                  source={{ uri: selectedDocPreview.fileUri }}
                  style={styles.fullPreviewImage}
                  resizeMode="contain"
                />
              ) : (
                <Text style={{ color: '#ffffff' }}>No image data found</Text>
              )}
            </View>
          </View>
        </Modal>
      )}

      {/* ---------------- COMPREHENSIVE USER DETAIL MODAL ---------------- */}
      {detailedUser && (
        <Modal
          visible={true}
          transparent={true}
          animationType="slide"
          onRequestClose={() => {
            setDetailedUser(null);
            setIsEditingUser(false);
          }}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { maxHeight: '92%', height: '92%' }]}>
              {/* Header */}
              <View style={styles.modalHeader}>
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={styles.userAvatarWrap}>
                    <Text style={styles.userAvatarText}>
                      {(detailedUser.name || 'U').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalTitle} numberOfLines={1}>
                      {detailedUser.name || 'Valued Customer'}
                    </Text>
                    <Text style={styles.modalSub}>
                      +91 {detailedUser.mobile} • {detailedUser.city || 'Verified Customer'}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setDetailedUser(null);
                    setIsEditingUser(false);
                  }}
                  style={styles.closeBtn}
                >
                  <Ionicons name="close" size={22} color="#64748b" />
                </TouchableOpacity>
              </View>

              {userEditSuccessMsg && (
                <View style={styles.modalSuccessBanner}>
                  <Ionicons name="checkmark-circle" size={18} color="#15803d" />
                  <Text style={styles.modalSuccessText}>{userEditSuccessMsg}</Text>
                </View>
              )}

              {/* Action Toolbar - Clean Icon-Only Action Buttons */}
              <View style={styles.detailActionToolbar}>
                <TouchableOpacity
                  style={[styles.quickActionPill, { backgroundColor: '#ecfdf5', borderColor: '#86efac' }]}
                  onPress={() => handleCallApplicant(detailedUser.mobile)}
                  activeOpacity={0.7}
                  accessibilityLabel="Call Customer"
                >
                  <Ionicons name="call" size={18} color="#059669" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickActionPill, { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }]}
                  onPress={() => {
                    const cleanMob = detailedUser.mobile.replace(/\D/g, '').slice(-10);
                    const msg = encodeURIComponent(`Hello ${detailedUser.name || 'Customer'}, this is Loan Point Admin regarding your profile.`);
                    Linking.openURL(`https://wa.me/91${cleanMob}?text=${msg}`).catch(() => { });
                  }}
                  activeOpacity={0.7}
                  accessibilityLabel="WhatsApp"
                >
                  <Ionicons name="logo-whatsapp" size={18} color="#16a34a" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickActionPill, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}
                  onPress={() => handleOpenSendNotification(detailedUser)}
                  activeOpacity={0.7}
                  accessibilityLabel="Send Notification"
                >
                  <Ionicons name="notifications" size={18} color="#2563eb" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickActionPill, { backgroundColor: isEditingUser ? '#fef3c7' : '#f8fafc', borderColor: '#cbd5e1' }]}
                  onPress={() => (isEditingUser ? setIsEditingUser(false) : handleStartEditUser(detailedUser))}
                  activeOpacity={0.7}
                  accessibilityLabel="Edit Customer"
                >
                  <Ionicons name={isEditingUser ? 'eye-outline' : 'create-outline'} size={18} color="#334155" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickActionPill, { backgroundColor: '#fef2f2', borderColor: '#fecaca' }]}
                  onPress={() => handleDeleteCustomerConfirm(detailedUser)}
                  disabled={isDeletingUser}
                  activeOpacity={0.7}
                  accessibilityLabel="Delete Customer"
                >
                  <Ionicons name="trash-outline" size={18} color="#dc2626" />
                </TouchableOpacity>
              </View>

              {/* Internal Tabs */}
              {!isEditingUser && (
                <View style={styles.userDetailTabsBar}>
                  {(
                    [
                      { key: 'overview', label: 'Overview', icon: 'person-outline' },
                      { key: 'loans', label: `Loans (${applications.filter((a) => (a.applicantMobile || '').replace(/\D/g, '').slice(-10) === detailedUser.mobile.replace(/\D/g, '').slice(-10)).length})`, icon: 'cash-outline' },
                      { key: 'documents', label: `Docs (${detailedUser.documents?.length || 0})`, icon: 'document-text-outline' },
                      { key: 'referrals', label: `Referrals (${referralLeads.filter((r) => r.referrerMobile.replace(/\D/g, '').slice(-10) === detailedUser.mobile.replace(/\D/g, '').slice(-10)).length})`, icon: 'gift-outline' },
                    ] as const
                  ).map((tab) => {
                    const isActive = activeUserDetailTab === tab.key;
                    return (
                      <TouchableOpacity
                        key={tab.key}
                        style={[styles.userDetailTabBtn, isActive && styles.userDetailTabBtnActive]}
                        onPress={() => setActiveUserDetailTab(tab.key)}
                        activeOpacity={0.7}
                      >
                        <Ionicons name={tab.icon as any} size={13} color={isActive ? '#0f172a' : '#64748b'} />
                        <Text style={[styles.userDetailTabText, isActive && styles.userDetailTabTextActive]}>
                          {tab.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {/* Modal Content Scroll Area */}
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
                {isEditingUser ? (
                  /* Edit User Form */
                  <View style={{ marginTop: 6 }}>
                    <Text style={[styles.inputGroupLabel, { marginTop: 0 }]}>Full Legal Name:</Text>
                    <TextInput
                      style={styles.modalInput}
                      value={editUserName}
                      onChangeText={setEditUserName}
                      placeholder="Customer Full Name"
                    />

                    <Text style={styles.inputGroupLabel}>Email Address:</Text>
                    <TextInput
                      style={styles.modalInput}
                      value={editUserEmail}
                      onChangeText={setEditUserEmail}
                      placeholder="e.g. name@example.com"
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />

                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputGroupLabel}>City / Location:</Text>
                        <TextInput
                          style={styles.modalInput}
                          value={editUserCity}
                          onChangeText={setEditUserCity}
                          placeholder="e.g. Mumbai"
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputGroupLabel}>Pincode:</Text>
                        <TextInput
                          style={styles.modalInput}
                          value={editUserPincode}
                          onChangeText={setEditUserPincode}
                          placeholder="6-digit Pincode"
                          keyboardType="numeric"
                          maxLength={6}
                        />
                      </View>
                    </View>

                    <Text style={styles.inputGroupLabel}>Date of Birth (DOB):</Text>
                    <TextInput
                      style={styles.modalInput}
                      value={editUserDob}
                      onChangeText={setEditUserDob}
                      placeholder="DD/MM/YYYY"
                    />

                    <Text style={styles.inputGroupLabel}>Employment Type:</Text>
                    <View style={styles.statusGrid}>
                      {(['Salaried', 'Self Employed', 'Business Owner', 'Agriculturist', 'Others'] as const).map((emp) => {
                        const isSelected = editUserEmployment === emp;
                        return (
                          <TouchableOpacity
                            key={emp}
                            style={[styles.statusOptionPill, isSelected && styles.statusOptionPillActive]}
                            onPress={() => setEditUserEmployment(emp)}
                            activeOpacity={0.7}
                          >
                            <Text style={[styles.statusOptionText, isSelected && styles.statusOptionTextActive]}>
                              {emp}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <Text style={styles.inputGroupLabel}>Monthly Net Income (₹):</Text>
                    <TextInput
                      style={styles.modalInput}
                      value={editUserIncome}
                      onChangeText={setEditUserIncome}
                      placeholder="Monthly Income"
                      keyboardType="numeric"
                    />

                    {/* Company & Employment Details */}
                    <Text style={styles.inputGroupLabel}>Company / Employer Name:</Text>
                    <TextInput
                      style={styles.modalInput}
                      value={editUserCompanyName}
                      onChangeText={setEditUserCompanyName}
                      placeholder="e.g. Tata Consultancy Services"
                    />

                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputGroupLabel}>Salary Bank:</Text>
                        <TextInput
                          style={styles.modalInput}
                          value={editUserSalaryBank}
                          onChangeText={setEditUserSalaryBank}
                          placeholder="e.g. HDFC Bank"
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputGroupLabel}>Work Experience:</Text>
                        <TextInput
                          style={styles.modalInput}
                          value={editUserWorkExp}
                          onChangeText={setEditUserWorkExp}
                          placeholder="e.g. 5 Years"
                        />
                      </View>
                    </View>

                    {/* Business Details (if business/self-employed) */}
                    <Text style={styles.inputGroupLabel}>Registered Business Name:</Text>
                    <TextInput
                      style={styles.modalInput}
                      value={editUserBusinessName}
                      onChangeText={setEditUserBusinessName}
                      placeholder="e.g. Patil Enterprises"
                    />

                    <Text style={styles.inputGroupLabel}>GSTIN (GST Number):</Text>
                    <TextInput
                      style={styles.modalInput}
                      value={editUserGstNumber}
                      onChangeText={setEditUserGstNumber}
                      placeholder="15-digit GSTIN"
                      autoCapitalize="characters"
                      maxLength={15}
                    />

                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputGroupLabel}>Credit Card Held?</Text>
                        <TextInput
                          style={styles.modalInput}
                          value={editUserHasCreditCard}
                          onChangeText={setEditUserHasCreditCard}
                          placeholder="Yes / No"
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputGroupLabel}>CIBIL Score Range:</Text>
                        <TextInput
                          style={styles.modalInput}
                          value={editUserCibilScore}
                          onChangeText={setEditUserCibilScore}
                          placeholder="e.g. 750+"
                        />
                      </View>
                    </View>

                    <Text style={styles.inputGroupLabel}>PAN Card Number:</Text>
                    <TextInput
                      style={styles.modalInput}
                      value={editUserPan}
                      onChangeText={setEditUserPan}
                      placeholder="ABCDE1234F"
                      autoCapitalize="characters"
                      maxLength={10}
                    />

                    <Text style={styles.inputGroupLabel}>Aadhaar Card Number:</Text>
                    <TextInput
                      style={styles.modalInput}
                      value={editUserAadhaar}
                      onChangeText={setEditUserAadhaar}
                      placeholder="12-digit Aadhaar Number"
                      keyboardType="numeric"
                      maxLength={14}
                    />

                    <Text style={styles.inputGroupLabel}>KYC Verification Status:</Text>
                    <TouchableOpacity
                      style={[
                        styles.kycToggleBtn,
                        { backgroundColor: editUserKyc ? '#ecfdf5' : '#fef2f2', borderColor: editUserKyc ? '#86efac' : '#fecaca' },
                      ]}
                      onPress={() => setEditUserKyc(!editUserKyc)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={editUserKyc ? 'checkmark-circle' : 'close-circle'}
                        size={18}
                        color={editUserKyc ? '#15803d' : '#dc2626'}
                      />
                      <Text style={[styles.kycToggleText, { color: editUserKyc ? '#15803d' : '#dc2626' }]}>
                        {editUserKyc ? 'KYC Complete (Verified)' : 'KYC Incomplete (Pending)'}
                      </Text>
                    </TouchableOpacity>

                    <View style={styles.modalBtnRow}>
                      <TouchableOpacity
                        style={styles.modalCancelBtn}
                        onPress={() => setIsEditingUser(false)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.modalCancelText}>Cancel</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.modalSaveBtn}
                        onPress={handleSaveUserEdit}
                        disabled={isSavingUserEdit}
                        activeOpacity={0.8}
                      >
                        {isSavingUserEdit ? (
                          <ActivityIndicator color="#ffffff" size="small" />
                        ) : (
                          <>
                            <Ionicons name="checkmark-done" size={16} color="#ffffff" />
                            <Text style={styles.modalSaveText}>Update Database</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : activeUserDetailTab === 'overview' ? (
                  /* Overview Tab */
                  <View style={{ gap: 12, marginTop: 8 }}>
                    {/* Status Highlights */}
                    <View style={styles.detailCard}>
                      <Text style={styles.detailCardHeader}>Account & KYC Status</Text>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>Customer Account</Text>
                        <Text style={styles.detailHighlightValue}>{detailedUser.referralCode || 'Active Member'}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>Registration Date</Text>
                        <Text style={styles.detailDataValue}>
                          {detailedUser.createdAt
                            ? new Date(detailedUser.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                            : detailedUser.memberSince || 'N/A'}
                        </Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>KYC Status</Text>
                        <View
                          style={[
                            styles.kycStatusBadge,
                            {
                              backgroundColor: detailedUser.isKycCompleted ? '#ecfdf5' : '#fef3c7',
                              borderColor: detailedUser.isKycCompleted ? '#86efac' : '#fde68a',
                            },
                          ]}
                        >
                          <Ionicons
                            name={detailedUser.isKycCompleted ? 'checkmark-circle' : 'time'}
                            size={12}
                            color={detailedUser.isKycCompleted ? '#15803d' : '#b45309'}
                          />
                          <Text
                            style={[
                              styles.kycStatusText,
                              { color: detailedUser.isKycCompleted ? '#15803d' : '#b45309' },
                            ]}
                          >
                            {detailedUser.isKycCompleted ? 'KYC Verified' : 'KYC Pending'}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>CIBIL Estimate</Text>
                        <Text style={[styles.detailDataValue, { color: '#059669', fontWeight: '800' }]}>
                          {detailedUser.cibilEstimateScore || 740} (Good)
                        </Text>
                      </View>
                    </View>

                    {/* Personal Information */}
                    <View style={styles.detailCard}>
                      <Text style={styles.detailCardHeader}>Personal & Contact Details</Text>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>Full Name</Text>
                        <Text style={styles.detailDataValue}>{detailedUser.name || 'Valued Customer'}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>Mobile Number</Text>
                        <Text style={styles.detailDataValue}>+91 {detailedUser.mobile}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>Email Address</Text>
                        <Text style={styles.detailDataValue}>{detailedUser.email || 'Not provided'}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>City / Address</Text>
                        <Text style={styles.detailDataValue}>{detailedUser.city || 'Not specified'}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>Pincode</Text>
                        <Text style={styles.detailDataValue}>{detailedUser.pincode || 'Not provided'}</Text>
                      </View>
                    </View>

                    {/* Financial Information */}
                    <View style={styles.detailCard}>
                      <Text style={styles.detailCardHeader}>Financial & Employment Information</Text>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>Employment Type</Text>
                        <Text style={styles.detailDataValue}>{detailedUser.employmentType || 'Salaried'}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>Monthly Income</Text>
                        <Text style={[styles.detailDataValue, { color: '#059669', fontWeight: '800' }]}>
                          {detailedUser.monthlyIncome ? `₹${detailedUser.monthlyIncome.toLocaleString('en-IN')}` : 'Not stated'}
                        </Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>PAN Card</Text>
                        <Text style={styles.detailDataValue}>{detailedUser.panNumber || 'Not provided'}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>Aadhaar Card</Text>
                        <Text style={styles.detailDataValue}>{detailedUser.aadhaarNumber || 'Not provided'}</Text>
                      </View>
                    </View>

                    {/* Referral & Growth */}
                    <View style={styles.detailCard}>
                      <Text style={styles.detailCardHeader}>Referrals & Partnership</Text>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>Referral Code</Text>
                        <Text style={styles.detailHighlightValue}>{detailedUser.referralCode || 'N/A'}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabelText}>Referred By</Text>
                        <Text style={styles.detailDataValue}>{detailedUser.referredBy || 'Direct Registration'}</Text>
                      </View>
                    </View>

                    {/* Danger Zone: Delete Account */}
                    <View style={[styles.detailCard, { borderColor: '#fecaca', backgroundColor: '#fff5f5' }]}>
                      <Text style={[styles.detailCardHeader, { color: '#dc2626' }]}>Customer Management Danger Zone</Text>
                      <Text style={{ fontSize: 11.5, color: '#64748b', marginBottom: 10, lineHeight: 16 }}>
                        Permanently delete this customer record from the database. All active sessions and credentials will be revoked immediately.
                      </Text>
                      <TouchableOpacity
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: '#dc2626',
                          borderRadius: 8,
                          paddingVertical: 9,
                          paddingHorizontal: 12,
                          gap: 6,
                        }}
                        onPress={() => handleDeleteCustomerConfirm(detailedUser)}
                        disabled={isDeletingUser}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="trash" size={15} color="#ffffff" />
                        <Text style={{ color: '#ffffff', fontSize: 12.5, fontWeight: '800' }}>
                          {isDeletingUser ? 'Deleting Customer...' : 'Delete Customer Account'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : activeUserDetailTab === 'loans' ? (
                  /* Loan Applications Tab */
                  <View style={{ marginTop: 8 }}>
                    {(() => {
                      const cleanMob = detailedUser.mobile.replace(/\D/g, '').slice(-10);
                      const userLoans = applications.filter(
                        (a) => (a.applicantMobile || '').replace(/\D/g, '').slice(-10) === cleanMob
                      );
                      const userIns = insuranceApps.filter(
                        (ins) => (ins.mobile || '').replace(/\D/g, '').slice(-10) === cleanMob
                      );

                      if (userLoans.length === 0 && userIns.length === 0) {
                        return (
                          <View style={styles.emptyState}>
                            <Ionicons name="folder-open-outline" size={36} color="#94a3b8" />
                            <Text style={styles.emptyTitle}>No Applications Yet</Text>
                            <Text style={styles.emptySubtitle}>Customer has not submitted any loan enquiries yet.</Text>
                          </View>
                        );
                      }

                      return (
                        <View style={{ gap: 10 }}>
                          {userLoans.map((app) => {
                            const badge = getStatusBadgeStyle(app.status);
                            return (
                              <View key={app.id} style={styles.innerAppItemCard}>
                                <View style={styles.appCardHeader}>
                                  <View style={{ flex: 1 }}>
                                    <Text style={styles.appIdText}>{app.id}</Text>
                                    <Text style={styles.appLoanType}>{app.loanTypeName}</Text>
                                  </View>
                                  <View style={[styles.statusBadge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
                                    <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                                      {app.status}
                                    </Text>
                                  </View>
                                </View>

                                <View style={styles.innerDetailRow}>
                                  <View style={{ flex: 1 }}>
                                    <Text style={styles.detailLabel}>Bank Name</Text>
                                    <Text style={styles.detailValue}>{app.bankName || 'Partner Bank'}</Text>
                                  </View>
                                  <View style={{ flex: 1 }}>
                                    <Text style={styles.detailLabel}>Requested Amount</Text>
                                    <Text style={styles.detailAmount}>₹{app.requestedAmount.toLocaleString('en-IN')}</Text>
                                  </View>
                                </View>

                                <View style={styles.innerDetailRow}>
                                  <View style={{ flex: 1 }}>
                                    <Text style={styles.detailLabel}>Tenure</Text>
                                    <Text style={styles.detailSub}>{app.tenureMonths} Months</Text>
                                  </View>
                                  <View style={{ flex: 1 }}>
                                    <Text style={styles.detailLabel}>Submission Date</Text>
                                    <Text style={styles.detailSub}>{app.submissionDate}</Text>
                                  </View>
                                </View>

                                {app.remarks || app.nextAction ? (
                                  <View style={styles.notesBox}>
                                    <Text style={styles.noteTitle}>Action: {app.nextAction || 'Under Review'}</Text>
                                    {app.remarks && <Text style={styles.noteText}>Remarks: {app.remarks}</Text>}
                                  </View>
                                ) : null}

                                <TouchableOpacity
                                  style={[styles.manageBtn, { marginTop: 6, alignSelf: 'flex-end', paddingVertical: 6 }]}
                                  onPress={() => {
                                    setDetailedUser(null);
                                    handleOpenEdit(app);
                                  }}
                                  activeOpacity={0.8}
                                >
                                  <Ionicons name="create-outline" size={13} color="#ffffff" />
                                  <Text style={styles.manageBtnText}>Update Loan</Text>
                                </TouchableOpacity>
                              </View>
                            );
                          })}

                          {userIns.map((ins) => (
                            <View key={ins.id} style={styles.innerAppItemCard}>
                              <View style={styles.appCardHeader}>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.appIdText}>{ins.id}</Text>
                                  <Text style={styles.appLoanType}>{ins.insuranceTypeName || ins.insuranceType}</Text>
                                </View>
                                <View style={styles.statusBadge}>
                                  <Text style={styles.statusBadgeText}>{ins.status}</Text>
                                </View>
                              </View>
                            </View>
                          ))}
                        </View>
                      );
                    })()}
                  </View>
                ) : activeUserDetailTab === 'documents' ? (
                  /* Documents Tab */
                  <View style={{ marginTop: 8 }}>
                    {(!detailedUser.documents || detailedUser.documents.length === 0) ? (
                      <View style={styles.emptyState}>
                        <Ionicons name="document-text-outline" size={36} color="#94a3b8" />
                        <Text style={styles.emptyTitle}>No Documents Uploaded</Text>
                        <Text style={styles.emptySubtitle}>Customer has not uploaded KYC or income proofs yet.</Text>
                      </View>
                    ) : (
                      detailedUser.documents.map((doc, idx) => (
                        <View key={doc.id || idx} style={styles.docItemCard}>
                          <View style={styles.docItemIconWrap}>
                            <Ionicons
                              name={
                                doc.fileType?.includes('pdf') || doc.mimeType?.includes('pdf')
                                  ? 'document-text'
                                  : 'image'
                              }
                              size={22}
                              color={doc.fileType?.includes('pdf') ? '#ef4444' : '#0284c7'}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.docItemTitle} numberOfLines={1}>
                              {doc.name || 'Document'}
                            </Text>
                            <Text style={styles.docItemSub}>
                              {doc.category || 'KYC'} • {doc.uploadDate || 'Uploaded'}
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <TouchableOpacity
                              style={styles.docItemOpenBtn}
                              onPress={() => handleOpenDocFile(doc)}
                              activeOpacity={0.8}
                            >
                              <Ionicons name="eye" size={14} color="#ffffff" />
                              <Text style={styles.docItemOpenBtnText}>View</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={[styles.docItemOpenBtn, { backgroundColor: '#fee2e2', borderWidth: 1, borderColor: '#fca5a5' }]}
                              onPress={() => handleDeleteCustomerDoc(doc, detailedUser)}
                              activeOpacity={0.8}
                            >
                              <Ionicons name="trash" size={13} color="#dc2626" />
                            </TouchableOpacity>
                          </View>
                        </View>
                      ))
                    )}
                  </View>
                ) : (
                  /* Referrals Tab */
                  <View style={{ marginTop: 8 }}>
                    {(() => {
                      const cleanMob = detailedUser.mobile.replace(/\D/g, '').slice(-10);
                      const userRefs = referralLeads.filter(
                        (r) => r.referrerMobile.replace(/\D/g, '').slice(-10) === cleanMob
                      );

                      if (userRefs.length === 0) {
                        return (
                          <View style={styles.emptyState}>
                            <Ionicons name="gift-outline" size={36} color="#94a3b8" />
                            <Text style={styles.emptyTitle}>No Referrals Yet</Text>
                            <Text style={styles.emptySubtitle}>Customer has not referred any leads yet.</Text>
                          </View>
                        );
                      }

                      return (
                        <View style={{ gap: 10 }}>
                          {userRefs.map((r) => (
                            <View key={r.id} style={styles.innerAppItemCard}>
                              <View style={styles.appCardHeader}>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.userCardName}>{r.friendName}</Text>
                                  <Text style={styles.userCardMobile}>+91 {r.friendMobile}</Text>
                                </View>
                                <View style={styles.statusBadge}>
                                  <Text style={styles.statusBadgeText}>{r.status}</Text>
                                </View>
                              </View>
                              <View style={styles.innerDetailRow}>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.detailLabel}>Product</Text>
                                  <Text style={styles.detailValue}>{r.loanProduct}</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.detailLabel}>Payout Status</Text>
                                  <Text style={[styles.detailValue, { color: '#059669' }]}>
                                    ₹{r.payoutAmount || 0} • {r.payoutStatus || 'Pending'}
                                  </Text>
                                </View>
                              </View>
                            </View>
                          ))}
                        </View>
                      );
                    })()}
                  </View>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}

      {/* ---------------- EXPORT FILTER MODAL ---------------- */}
      {showExportFilterModal && (
        <Modal
          visible={true}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setShowExportFilterModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { maxWidth: 420 }]}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  Export {activeAdminTab.toUpperCase()} ({exportFormat.toUpperCase()})
                </Text>
                <TouchableOpacity onPress={() => setShowExportFilterModal(false)} style={{ padding: 4 }}>
                  <Ionicons name="close" size={20} color="#64748B" />
                </TouchableOpacity>
              </View>

              <View style={{ padding: 16, gap: 14 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#334155' }}>
                  Select Date Filter
                </Text>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity
                    onPress={() => setExportDateMode('all')}
                    style={{
                      flex: 1,
                      paddingVertical: 10,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: exportDateMode === 'all' ? '#075665' : '#CBD5E1',
                      backgroundColor: exportDateMode === 'all' ? '#ECFEFF' : '#FFFFFF',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: exportDateMode === 'all' ? '#075665' : '#475569' }}>
                      All Days
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setExportDateMode('range')}
                    style={{
                      flex: 1,
                      paddingVertical: 10,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: exportDateMode === 'range' ? '#075665' : '#CBD5E1',
                      backgroundColor: exportDateMode === 'range' ? '#ECFEFF' : '#FFFFFF',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: exportDateMode === 'range' ? '#075665' : '#475569' }}>
                      Date Range
                    </Text>
                  </TouchableOpacity>
                </View>

                {exportDateMode === 'range' && (
                  <View style={{ gap: 12 }}>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {[
                        { label: 'Today', days: 0 },
                        { label: 'Last 7 Days', days: 7 },
                        { label: 'Last 30 Days', days: 30 },
                      ].map((preset) => (
                        <TouchableOpacity
                          key={preset.label}
                          onPress={() => applyQuickExportRange(preset.days)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 8,
                            backgroundColor: '#F1F5F9',
                            borderWidth: 1,
                            borderColor: '#E2E8F0',
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '600', color: '#334155' }}>
                            {preset.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 4 }}>
                          From Date
                        </Text>
                        <TouchableOpacity
                          onPress={() => {
                            const parsed = parseExportDate(exportFromDate);
                            setCalendarMonth(parsed ? new Date(parsed) : new Date());
                            setCalendarTarget('from');
                          }}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            borderWidth: 1,
                            borderColor: '#CBD5E1',
                            borderRadius: 8,
                            paddingHorizontal: 10,
                            paddingVertical: 10,
                            backgroundColor: '#FFFFFF',
                          }}
                        >
                          <Text style={{ fontSize: 13, color: exportFromDate ? '#0F172A' : '#94A3B8' }}>
                            {exportFromDate || 'DD-MM-YYYY'}
                          </Text>
                          <Ionicons name="calendar-outline" size={16} color="#075665" />
                        </TouchableOpacity>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 4 }}>
                          To Date
                        </Text>
                        <TouchableOpacity
                          onPress={() => {
                            const parsed = parseExportDate(exportToDate) || parseExportDate(exportFromDate);
                            setCalendarMonth(parsed ? new Date(parsed) : new Date());
                            setCalendarTarget('to');
                          }}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            borderWidth: 1,
                            borderColor: '#CBD5E1',
                            borderRadius: 8,
                            paddingHorizontal: 10,
                            paddingVertical: 10,
                            backgroundColor: '#FFFFFF',
                          }}
                        >
                          <Text style={{ fontSize: 13, color: exportToDate ? '#0F172A' : '#94A3B8' }}>
                            {exportToDate || 'DD-MM-YYYY'}
                          </Text>
                          <Ionicons name="calendar-outline" size={16} color="#075665" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                )}

                {exportFilterError ? (
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#DC2626' }}>
                    {exportFilterError}
                  </Text>
                ) : null}

                <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                  <TouchableOpacity
                    onPress={() => setShowExportFilterModal(false)}
                    style={{
                      flex: 1,
                      paddingVertical: 11,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: '#CBD5E1',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#475569' }}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={async () => {
                      setExportFilterError('');
                      if (exportDateMode === 'range') {
                        if (!exportFromDate.trim() || !exportToDate.trim()) {
                          const msg = 'Please select both From Date and To Date.';
                          setExportFilterError(msg);
                          Alert.alert('Missing Date', msg);
                          return;
                        }
                        const fromTs = parseExportDate(exportFromDate);
                        const toTs = parseExportDate(exportToDate);
                        if (fromTs === null || toTs === null) {
                          const msg = 'Please select valid From Date and To Date.';
                          setExportFilterError(msg);
                          Alert.alert('Invalid Date', msg);
                          return;
                        }
                        if (toTs < fromTs) {
                          const msg = 'To Date cannot be earlier than From Date.';
                          setExportFilterError(msg);
                          Alert.alert('Invalid Date Range', msg);
                          return;
                        }
                      }
                      const { rows } = getExportTabData(exportDateMode, exportFromDate, exportToDate);
                      if (rows.length === 0) {
                        const msg = `No ${activeAdminTab} records found for the selected date range.`;
                        setExportFilterError(msg);
                        Alert.alert('No Data', msg);
                        return;
                      }
                      setShowExportFilterModal(false);
                      if (exportFormat === 'csv') {
                        await handleExportCurrentTabCsv(exportDateMode, exportFromDate, exportToDate);
                      } else {
                        await handleExportCurrentTabXls(exportDateMode, exportFromDate, exportToDate);
                      }
                    }}
                    style={{
                      flex: 1,
                      paddingVertical: 11,
                      borderRadius: 10,
                      backgroundColor: exportFormat === 'xls' ? '#166534' : '#075665',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF' }}>
                      Download {exportFormat.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* ---------------- CALENDAR PICKER MODAL ---------------- */}
      {calendarTarget !== null && (
        <Modal
          visible={true}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setCalendarTarget(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { maxWidth: 360, padding: 16 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <TouchableOpacity
                  onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                  style={{ padding: 6, borderRadius: 8, backgroundColor: '#F1F5F9' }}
                >
                  <Ionicons name="chevron-back" size={18} color="#0F172A" />
                </TouchableOpacity>
                <Text style={{ fontSize: 15, fontWeight: '700', color: '#0F172A' }}>
                  {calendarMonth.toLocaleString('en-IN', { month: 'long', year: 'numeric' })}
                </Text>
                <TouchableOpacity
                  onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                  style={{ padding: 6, borderRadius: 8, backgroundColor: '#F1F5F9' }}
                >
                  <Ionicons name="chevron-forward" size={18} color="#0F172A" />
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row', marginBottom: 6 }}>
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                  <Text key={d} style={{ flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', color: '#64748B' }}>
                    {d}
                  </Text>
                ))}
              </View>

              {(() => {
                const year = calendarMonth.getFullYear();
                const month = calendarMonth.getMonth();
                const firstDay = new Date(year, month, 1).getDay();
                const daysInMonth = new Date(year, month + 1, 0).getDate();
                const cells: (number | null)[] = Array(firstDay).fill(null);
                for (let day = 1; day <= daysInMonth; day++) cells.push(day);
                while (cells.length % 7 !== 0) cells.push(null);

                const fromTs = parseExportDate(exportFromDate);
                const selectedStr = calendarTarget === 'from' ? exportFromDate : exportToDate;

                const rows: (number | null)[][] = [];
                for (let i = 0; i < cells.length; i += 7) {
                  rows.push(cells.slice(i, i + 7));
                }

                return rows.map((week, wIdx) => (
                  <View key={wIdx} style={{ flexDirection: 'row', marginBottom: 4 }}>
                    {week.map((day, dIdx) => {
                      if (!day) return <View key={dIdx} style={{ flex: 1, height: 36 }} />;
                      const cellDate = new Date(year, month, day);
                      const cellTs = cellDate.setHours(0, 0, 0, 0);
                      const cellStr = `${String(day).padStart(2, '0')}-${String(month + 1).padStart(2, '0')}-${year}`;
                      const isDisabled = calendarTarget === 'to' && fromTs !== null && cellTs < fromTs;
                      const isSelected = selectedStr === cellStr;

                      return (
                        <TouchableOpacity
                          key={dIdx}
                          disabled={isDisabled}
                          onPress={() => {
                            if (calendarTarget === 'from') {
                              setExportFromDate(cellStr);
                              const currentToTs = parseExportDate(exportToDate);
                              if (currentToTs !== null && currentToTs < cellTs) {
                                setExportToDate(cellStr);
                              }
                            } else {
                              setExportToDate(cellStr);
                            }
                            setCalendarTarget(null);
                          }}
                          style={{
                            flex: 1,
                            height: 36,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: 8,
                            backgroundColor: isSelected ? '#075665' : 'transparent',
                            opacity: isDisabled ? 0.3 : 1,
                          }}
                        >
                          <Text style={{ fontSize: 13, fontWeight: isSelected ? '700' : '500', color: isSelected ? '#FFFFFF' : '#0F172A' }}>
                            {day}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ));
              })()}

              <TouchableOpacity
                onPress={() => setCalendarTarget(null)}
                style={{ marginTop: 10, paddingVertical: 9, borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center' }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#475569' }}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* ---------------- CREATE CUSTOMER MODAL ---------------- */}
      {showCreateCustomerModal && (
        <Modal
          visible={true}
          transparent={true}
          animationType="slide"
          onRequestClose={() => {
            if (!isCreatingCustomer) setShowCreateCustomerModal(false);
          }}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { maxHeight: '90%' }]}>
              {/* Header */}
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>Create New Customer</Text>
                  <Text style={styles.modalSub}>
                    Register a new customer account directly into the database
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowCreateCustomerModal(false)}
                  disabled={isCreatingCustomer}
                  style={styles.closeBtn}
                >
                  <Ionicons name="close" size={22} color="#64748b" />
                </TouchableOpacity>
              </View>

              {createCustomerError && (
                <View style={[styles.modalSuccessBanner, { backgroundColor: '#fef2f2', borderColor: '#fca5a5' }]}>
                  <Ionicons name="alert-circle" size={18} color="#dc2626" />
                  <Text style={[styles.modalSuccessText, { color: '#dc2626' }]}>{createCustomerError}</Text>
                </View>
              )}

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
                {/* Full Legal Name */}
                <Text style={styles.inputGroupLabel}>
                  Full Legal Name <Text style={{ color: '#dc2626' }}>*</Text>:
                </Text>
                <TextInput
                  style={styles.modalInput}
                  value={newCustName}
                  onChangeText={setNewCustName}
                  placeholder="e.g. Ramesh S. Patil"
                  placeholderTextColor="#94a3b8"
                />

                {/* 10-digit Mobile */}
                <Text style={styles.inputGroupLabel}>
                  Mobile Number (10 Digits) <Text style={{ color: '#dc2626' }}>*</Text>:
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{ backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 10 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#334155' }}>+91</Text>
                  </View>
                  <TextInput
                    style={[styles.modalInput, { flex: 1 }]}
                    value={newCustMobile}
                    onChangeText={setNewCustMobile}
                    placeholder="10-digit Mobile Number"
                    placeholderTextColor="#94a3b8"
                    keyboardType="phone-pad"
                    maxLength={10}
                  />
                </View>

                {/* Email Address */}
                <Text style={styles.inputGroupLabel}>Email Address (Optional):</Text>
                <TextInput
                  style={styles.modalInput}
                  value={newCustEmail}
                  onChangeText={setNewCustEmail}
                  placeholder="e.g. ramesh@gmail.com"
                  placeholderTextColor="#94a3b8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />

                {/* City */}
                <Text style={styles.inputGroupLabel}>City / Location:</Text>
                <TextInput
                  style={styles.modalInput}
                  value={newCustCity}
                  onChangeText={setNewCustCity}
                  placeholder="e.g. Mumbai, Pune, Nagpur"
                  placeholderTextColor="#94a3b8"
                />

                {/* Employment Type */}
                <Text style={styles.inputGroupLabel}>Employment Type:</Text>
                <View style={styles.statusGrid}>
                  {(['Salaried', 'Self Employed', 'Business Owner', 'Agriculturist', 'Others'] as const).map((emp) => {
                    const isSelected = newCustEmployment === emp;
                    return (
                      <TouchableOpacity
                        key={emp}
                        style={[styles.statusOptionPill, isSelected && styles.statusOptionPillActive]}
                        onPress={() => setNewCustEmployment(emp)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.statusOptionText, isSelected && styles.statusOptionTextActive]}>
                          {emp}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Monthly Income */}
                <Text style={styles.inputGroupLabel}>Monthly Net Income (₹):</Text>
                <TextInput
                  style={styles.modalInput}
                  value={newCustIncome}
                  onChangeText={setNewCustIncome}
                  placeholder="e.g. 50000"
                  placeholderTextColor="#94a3b8"
                  keyboardType="numeric"
                />

                {/* PAN Number */}
                <Text style={styles.inputGroupLabel}>PAN Card Number:</Text>
                <TextInput
                  style={styles.modalInput}
                  value={newCustPan}
                  onChangeText={setNewCustPan}
                  placeholder="e.g. ABCDE1234F"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="characters"
                  maxLength={10}
                />

                {/* Aadhaar Number */}
                <Text style={styles.inputGroupLabel}>Aadhaar Card Number:</Text>
                <TextInput
                  style={styles.modalInput}
                  value={newCustAadhaar}
                  onChangeText={setNewCustAadhaar}
                  placeholder="12-digit Aadhaar Number"
                  placeholderTextColor="#94a3b8"
                  keyboardType="numeric"
                  maxLength={12}
                />

                {/* KYC Verification Toggle */}
                <Text style={styles.inputGroupLabel}>Initial KYC Verification Status:</Text>
                <TouchableOpacity
                  style={[
                    styles.kycToggleBtn,
                    { backgroundColor: newCustKyc ? '#ecfdf5' : '#f8fafc', borderColor: newCustKyc ? '#86efac' : '#cbd5e1' },
                  ]}
                  onPress={() => setNewCustKyc(!newCustKyc)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={newCustKyc ? 'checkmark-circle' : 'ellipse-outline'}
                    size={18}
                    color={newCustKyc ? '#15803d' : '#64748b'}
                  />
                  <Text style={[styles.kycToggleText, { color: newCustKyc ? '#15803d' : '#475569' }]}>
                    {newCustKyc ? 'KYC Verified (Documents Checked)' : 'KYC Pending (Unverified)'}
                  </Text>
                </TouchableOpacity>

                {/* Buttons */}
                <View style={[styles.modalBtnRow, { marginTop: 16 }]}>
                  <TouchableOpacity
                    style={styles.modalCancelBtn}
                    onPress={() => setShowCreateCustomerModal(false)}
                    disabled={isCreatingCustomer}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.modalSaveBtn, { backgroundColor: '#059669' }]}
                    onPress={handleCreateCustomerSubmit}
                    disabled={isCreatingCustomer}
                    activeOpacity={0.8}
                  >
                    {isCreatingCustomer ? (
                      <ActivityIndicator color="#ffffff" size="small" />
                    ) : (
                      <>
                        <Ionicons name="person-add" size={16} color="#ffffff" />
                        <Text style={styles.modalSaveText}>Create Customer</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}

      {/* ---------------- DELETE CUSTOMER CONFIRMATION POPUP MODAL ---------------- */}
      {customerToDelete && (
        <Modal
          visible={true}
          transparent={true}
          animationType="fade"
          onRequestClose={() => {
            if (!isDeletingUser) setCustomerToDelete(null);
          }}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { maxWidth: 380 }]}>
              <View style={{ alignItems: 'center', marginBottom: 14 }}>
                <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: '#fef2f2', alignItems: 'center', justifyContent: 'center', marginBottom: 10, borderWidth: 1.5, borderColor: '#fca5a5' }}>
                  <Ionicons name="trash" size={28} color="#dc2626" />
                </View>
                <Text style={{ fontSize: 17, fontWeight: '900', color: '#0f172a', textAlign: 'center', marginBottom: 4 }}>
                  Delete Customer Account?
                </Text>
                <Text style={{ fontSize: 13, color: '#64748b', textAlign: 'center', fontWeight: '600' }}>
                  {customerToDelete.name || 'Customer'} (+91 {customerToDelete.mobile})
                </Text>
              </View>

              <View style={{ backgroundColor: '#fff5f5', borderWidth: 1, borderColor: '#fed7d7', borderRadius: 10, padding: 12, marginBottom: 16 }}>
                <Text style={{ fontSize: 12, color: '#991b1b', lineHeight: 17, fontWeight: '600' }}>
                  • All active credentials and login sessions will be permanently revoked.{'\n'}
                  • Customer profile will be deleted from database.{'\n'}
                  • Any historical applications will be archived for audit compliance.
                </Text>
              </View>

              <View style={styles.modalBtnRow}>
                <TouchableOpacity
                  style={[styles.modalCancelBtn, { flex: 1 }]}
                  onPress={() => setCustomerToDelete(null)}
                  disabled={isDeletingUser}
                  activeOpacity={0.7}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalSaveBtn, { flex: 1, backgroundColor: '#dc2626' }]}
                  onPress={executeDeleteCustomer}
                  disabled={isDeletingUser}
                  activeOpacity={0.85}
                >
                  {isDeletingUser ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <>
                      <Ionicons name="trash-outline" size={16} color="#ffffff" />
                      <Text style={styles.modalSaveText}>Yes, Delete</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* ---------------- SEND NOTIFICATION MODAL ---------------- */}
      {notificationTargetUser && (
        <Modal
          visible={true}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setNotificationTargetUser(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>Send Message / Notification</Text>
                  <Text style={styles.modalSub}>
                    To: {notificationTargetUser.name || 'Customer'} (+91 {notificationTargetUser.mobile})
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setNotificationTargetUser(null)} style={styles.closeBtn}>
                  <Ionicons name="close" size={22} color="#64748b" />
                </TouchableOpacity>
              </View>

              {notifSuccessMsg && (
                <View style={styles.modalSuccessBanner}>
                  <Ionicons name="checkmark-circle" size={18} color="#15803d" />
                  <Text style={styles.modalSuccessText}>{notifSuccessMsg}</Text>
                </View>
              )}

              {/* Old Messages and Notifications Toggle Button */}
              {(() => {
                const userHistory = notificationService.getUserNotifications(notificationTargetUser.id);
                return (
                  <View style={{ marginTop: 8, marginBottom: 10 }}>
                    <TouchableOpacity
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: '#f8fafc',
                        borderWidth: 1,
                        borderColor: '#cbd5e1',
                        borderRadius: 8,
                        paddingVertical: 8,
                        paddingHorizontal: 12,
                      }}
                      onPress={() => setShowOldMessages(!showOldMessages)}
                      activeOpacity={0.8}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Ionicons name="time-outline" size={16} color="#004aad" />
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#004aad' }}>
                          Old Messages & Notifications ({userHistory.length})
                        </Text>
                      </View>
                      <Ionicons
                        name={showOldMessages ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color="#64748b"
                      />
                    </TouchableOpacity>

                    {showOldMessages && (
                      <View style={{ maxHeight: 180, marginTop: 8, backgroundColor: '#f1f5f9', borderRadius: 8, padding: 8 }}>
                        {userHistory.length === 0 ? (
                          <Text style={{ fontSize: 11.5, color: '#64748b', textAlign: 'center', paddingVertical: 10 }}>
                            No previous notifications found for this customer.
                          </Text>
                        ) : (
                          <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={true}>
                            {userHistory.map((msg) => (
                              <View
                                key={msg.id}
                                style={{
                                  backgroundColor: '#ffffff',
                                  borderRadius: 6,
                                  padding: 8,
                                  marginBottom: 6,
                                  borderLeftWidth: 3,
                                  borderLeftColor: msg.sender === 'user' ? '#059669' : '#2563eb',
                                }}
                              >
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
                                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#0f172a', flex: 1 }} numberOfLines={1}>
                                    {msg.title}
                                  </Text>
                                  <Text style={{ fontSize: 10, color: '#94a3b8', fontWeight: '600' }}>
                                    {msg.timestamp}
                                  </Text>
                                </View>
                                <Text style={{ fontSize: 11, color: '#475569', lineHeight: 15 }}>
                                  {msg.message}
                                </Text>
                              </View>
                            ))}
                          </ScrollView>
                        )}
                      </View>
                    )}
                  </View>
                );
              })()}

              <Text style={styles.inputGroupLabel}>Notification Title:</Text>
              <TextInput
                style={styles.modalInput}
                value={notifTitle}
                onChangeText={setNotifTitle}
                placeholder="e.g. Loan Point Update"
              />

              <Text style={styles.inputGroupLabel}>Message Body:</Text>
              <TextInput
                style={[styles.modalInput, { minHeight: 90 }]}
                value={notifMessage}
                onChangeText={setNotifMessage}
                placeholder="Write your push notification / message to customer..."
                multiline
                numberOfLines={4}
              />

              <View style={styles.modalBtnRow}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setNotificationTargetUser(null)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalSaveBtn, { backgroundColor: '#2563eb' }]}
                  onPress={handleSendNotification}
                  disabled={isSendingNotif}
                  activeOpacity={0.8}
                >
                  {isSendingNotif ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <>
                      <Ionicons name="send" size={15} color="#ffffff" />
                      <Text style={styles.modalSaveText}>Dispatch Notification</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* ================= 3-LINE MENU DRAWER MODAL ================= */}
      <Modal
        visible={showMenuDrawer}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowMenuDrawer(false)}
      >
        <TouchableOpacity
          style={styles.menuDrawerOverlay}
          activeOpacity={1}
          onPress={() => setShowMenuDrawer(false)}
        >
          <TouchableOpacity
            style={styles.menuDrawerContent}
            activeOpacity={1}
            onPress={(e) => e.stopPropagation?.()}
          >
            {/* Drawer Header */}
            <View style={styles.drawerHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={styles.drawerIconBox}>
                  <Ionicons name="shield-checkmark" size={18} color="#ffffff" />
                </View>
                <View>
                  <Text style={styles.drawerTitle}>Admin Navigation</Text>
                  <Text style={styles.drawerSub}>Loan Point CMS</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setShowMenuDrawer(false)}
                style={styles.drawerCloseBtn}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            {/* Drawer Options List */}
            <ScrollView style={{ flex: 1, paddingVertical: 8 }} showsVerticalScrollIndicator={false}>
              {[
                { id: 'loans', label: 'Loan Applications', icon: 'cash', count: applications.length, color: '#075665' },
                { id: 'insurance', label: 'Insurance Requests', icon: 'shield-checkmark', count: insuranceApps.length, color: '#008ecc' },
                { id: 'referrals', label: 'Customer Referrals', icon: 'gift', count: referralLeads.length, color: '#d97706' },
                { id: 'users', label: 'Registered Customers', icon: 'people', count: registeredUsers.length, color: '#7c3aed' },
                { id: 'messages', label: 'Customer Messages', icon: 'chatbubbles', count: customerMessages.length, color: '#2563eb' },
              ].map((item) => {
                const isActive = activeAdminTab === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.drawerItem, isActive && styles.drawerItemActive]}
                    onPress={() => {
                      setActiveAdminTab(item.id as any);
                      setShowMenuDrawer(false);
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.drawerItemIconBox, { backgroundColor: isActive ? item.color : '#f1f5f9' }]}>
                      <Ionicons
                        name={item.icon as any}
                        size={17}
                        color={isActive ? '#ffffff' : item.color}
                      />
                    </View>
                    <Text style={[styles.drawerItemText, isActive && styles.drawerItemTextActive]}>
                      {item.label}
                    </Text>
                    <View style={[styles.drawerBadge, isActive && { backgroundColor: item.color }]}>
                      <Text style={[styles.drawerBadgeText, isActive && { color: '#ffffff' }]}>
                        {item.count}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}

              {/* Quick Actions inside Drawer */}
              <View style={{ height: 1, backgroundColor: '#f1f5f9', marginVertical: 12, marginHorizontal: 16 }} />

              <Text style={{ fontSize: 11, fontWeight: '800', color: '#94a3b8', paddingHorizontal: 16, marginBottom: 8, letterSpacing: 0.5 }}>
                ADMIN CONTROLS
              </Text>

              {/* Graphical Reports Quick Toggle */}
              <TouchableOpacity
                style={styles.drawerItem}
                onPress={() => {
                  setShowGraphicalReports(!showGraphicalReports);
                  setShowMenuDrawer(false);
                }}
                activeOpacity={0.75}
              >
                <View style={[styles.drawerItemIconBox, { backgroundColor: showGraphicalReports ? '#059669' : '#f1f5f9' }]}>
                  <Ionicons
                    name={showGraphicalReports ? 'pie-chart' : 'pie-chart-outline'}
                    size={17}
                    color={showGraphicalReports ? '#ffffff' : '#059669'}
                  />
                </View>
                <Text style={styles.drawerItemText}>
                  {showGraphicalReports ? 'Hide Graphical Reports' : 'View Graphical Reports'}
                </Text>
              </TouchableOpacity>

              {/* Add Customer Quick Action */}
              <TouchableOpacity
                style={styles.drawerItem}
                onPress={() => {
                  setShowMenuDrawer(false);
                  handleOpenCreateCustomerModal();
                }}
                activeOpacity={0.75}
              >
                <View style={[styles.drawerItemIconBox, { backgroundColor: '#f1f5f9' }]}>
                  <Ionicons name="person-add" size={17} color="#059669" />
                </View>
                <Text style={styles.drawerItemText}>+ Add New Customer</Text>
              </TouchableOpacity>

              {/* Refresh Database */}
              <TouchableOpacity
                style={styles.drawerItem}
                onPress={() => {
                  setShowMenuDrawer(false);
                  refreshList();
                }}
                activeOpacity={0.75}
              >
                <View style={[styles.drawerItemIconBox, { backgroundColor: '#f1f5f9' }]}>
                  <Ionicons name="refresh" size={17} color="#008ecc" />
                </View>
                <Text style={styles.drawerItemText}>Refresh Data</Text>
              </TouchableOpacity>

              {/* Switch to Customer View (if prop passed) */}
              {onSwitchToCustomerView && (
                <TouchableOpacity
                  style={styles.drawerItem}
                  onPress={() => {
                    setShowMenuDrawer(false);
                    onSwitchToCustomerView();
                  }}
                  activeOpacity={0.75}
                >
                  <View style={[styles.drawerItemIconBox, { backgroundColor: '#f1f5f9' }]}>
                    <Ionicons name="swap-horizontal" size={17} color="#d97706" />
                  </View>
                  <Text style={styles.drawerItemText}>Switch to Customer App</Text>
                </TouchableOpacity>
              )}
            </ScrollView>

            {/* Drawer Footer with Admin Info & Logout */}
            <View style={styles.drawerFooter}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#075665', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="person" size={16} color="#ffffff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#0f172a' }} numberOfLines={1}>
                    {currentUser?.name || 'Administrator'}
                  </Text>
                  <Text style={{ fontSize: 11, color: '#64748b' }}>Super Admin</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.drawerLogoutBtn}
                onPress={() => {
                  setShowMenuDrawer(false);
                  onLogout();
                }}
                activeOpacity={0.75}
              >
                <Ionicons name="log-out-outline" size={16} color="#dc2626" />
                <Text style={styles.drawerLogoutText}>Logout Admin Session</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  // Modern Chart & Analytics Styles
  chartTotalBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  chartTotalBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#075665',
  },
  donutContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
    position: 'relative',
  },
  donutCenterLabel: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenterNumber: {
    fontSize: 20,
    fontWeight: '900',
    color: '#075665',
  },
  donutCenterSub: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    marginTop: -2,
  },
  modernStatusCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 9,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderLeftWidth: 3.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  modernStatusCardLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  modernStatusCardPct: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  modernStatusCardCount: {
    fontSize: 15,
    fontWeight: '900',
  },
  modernStatusCardUnit: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '600',
  },
  verticalBarChartContainer: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  barColumnsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 140,
    paddingTop: 16,
    paddingBottom: 4,
  },
  singleBarColumn: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 3,
  },
  barValueTop: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#075665',
    marginBottom: 4,
  },
  barColumnTrack: {
    width: '100%',
    maxWidth: 24,
    height: 85,
    backgroundColor: '#e2e8f0',
    borderRadius: 6,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  barColumnFill: {
    width: '100%',
    borderRadius: 6,
  },
  barLabelBottom: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
    marginTop: 5,
  },
  barSubCount: {
    fontSize: 9,
    color: '#94a3b8',
    fontWeight: '600',
  },
  trendSvgContainer: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  trendMonthsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginTop: 4,
  },
  trendMonthText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748b',
  },
  kycGaugeCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  // 3-Line Menu Drawer Styles
  menuDrawerBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  menuDrawerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  menuDrawerContent: {
    width: '80%',
    maxWidth: 320,
    backgroundColor: '#ffffff',
    height: '100%',
    paddingTop: Platform.OS === 'ios' ? 48 : 24,
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 16,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  drawerIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#075665',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  drawerSub: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  drawerCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 16,
    gap: 12,
  },
  drawerItemActive: {
    backgroundColor: '#f8fafc',
    borderLeftWidth: 3.5,
    borderLeftColor: '#075665',
  },
  drawerItemIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerItemText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  drawerItemTextActive: {
    color: '#075665',
    fontWeight: '800',
  },
  drawerBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  drawerBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
  },
  drawerFooter: {
    marginTop: 'auto',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    backgroundColor: '#f8fafc',
  },
  drawerLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    paddingVertical: 9,
    borderRadius: 8,
  },
  drawerLogoutText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#dc2626',
  },
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },
  header: {
    backgroundColor: '#075665',
    paddingTop: Platform.OS === 'ios' ? 44 : 20,
    paddingBottom: 14,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 142, 204, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(0, 142, 204, 0.5)',
  },
  adminBadgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchModeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },
  switchModeText: {
    color: '#0f172a',
    fontSize: 11.5,
    fontWeight: '800',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  logoutText: {
    color: '#fca5a5',
    fontSize: 11.5,
    fontWeight: '700',
  },
  headerWelcome: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  headerSub: {
    color: '#cbd5e1',
    fontSize: 11.5,
    marginTop: 2,
  },
  topTabsContainer: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    paddingBottom: 2,
  },
  topTabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  topTabBtnActive: {
    backgroundColor: '#ffffff',
    borderColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  topTabBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  topTabBtnTextActive: {
    color: '#075665',
    fontWeight: '900',
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 40,
  },
  // Graphical Reports Toggle & Dashboard Styles
  graphToggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  graphIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#075665',
    alignItems: 'center',
    justifyContent: 'center',
  },
  graphToggleTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#075665',
  },
  graphToggleSub: {
    fontSize: 10.5,
    color: '#64748b',
    fontWeight: '600',
  },
  graphToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  graphToggleBtnActive: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  graphToggleBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#059669',
  },
  chartsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 3,
  },
  chartTabsRow: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    padding: 3,
    borderRadius: 10,
    gap: 4,
  },
  chartTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: 8,
  },
  chartTabBtnActive: {
    backgroundColor: '#075665',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  chartTabText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748b',
  },
  chartTabTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  chartSectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
  },
  chartSectionSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
    marginBottom: 10,
  },
  multiProgressBar: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: '#e2e8f0',
    marginBottom: 12,
  },
  statusLegendGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusLegendCard: {
    width: '48%',
    padding: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  horizontalBarTrack: {
    height: 9,
    backgroundColor: '#f1f5f9',
    borderRadius: 5,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  horizontalBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  userRatioBox: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderLeftWidth: 3.5,
    borderRadius: 8,
    padding: 8,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  statCardGrid: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  statLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '700',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a',
    marginVertical: 3,
  },
  statSub: {
    fontSize: 10,
    color: '#059669',
    fontWeight: '700',
  },
  inboxCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderLeftWidth: 4,
    borderLeftColor: '#059669',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  inboxCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  inboxUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  inboxUserName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  inboxUserMobile: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748b',
  },
  inboxTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  inboxTime: {
    fontSize: 10.5,
    color: '#94a3b8',
    fontWeight: '600',
  },
  inboxBody: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  inboxMessageText: {
    fontSize: 12.5,
    color: '#334155',
    lineHeight: 18,
  },
  inboxActionRow: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    padding: 0,
  },
  filterScroll: {
    gap: 8,
    paddingBottom: 14,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  filterChipActive: {
    backgroundColor: '#075665',
    borderColor: '#075665',
  },
  filterChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#ffffff',
  },
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    width: '100%',
  },
  listHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  listSectionTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0f172a',
  },
  addCustomerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 8,
    backgroundColor: '#059669',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#059669',
  },
  addCustomerBtnText: {
    fontSize: 11.5,
    color: '#ffffff',
    fontWeight: '800',
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 8,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  refreshBtnText: {
    fontSize: 11.5,
    color: '#059669',
    fontWeight: '800',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#334155',
    marginTop: 10,
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  appCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 3,
  },
  appCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  appIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  appIdText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.4,
  },
  appLoanType: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  appDetailsRow: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
    gap: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  detailItem: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748b',
  },
  detailAmount: {
    fontSize: 15,
    fontWeight: '900',
    color: '#059669',
    marginTop: 2,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
  detailSub: {
    fontSize: 10.5,
    color: '#94a3b8',
    marginTop: 1,
    fontWeight: '600',
  },
  notesBox: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 9,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  noteTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#475569',
  },
  noteText: {
    fontSize: 11.5,
    color: '#334155',
    marginTop: 2,
    lineHeight: 16,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  contactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingVertical: 7,
    paddingHorizontal: 9,
    borderRadius: 8,
    gap: 4,
    flexShrink: 0,
  },
  contactBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  loanDetailViewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingVertical: 7,
    paddingHorizontal: 9,
    borderRadius: 8,
    gap: 4,
    flexShrink: 0,
  },
  loanDetailViewBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
  },
  viewDocsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 8,
    gap: 3,
    flexShrink: 0,
  },
  viewDocsBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
  },
  manageBtn: {
    flex: 1,
    minWidth: 76,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#075665',
    paddingVertical: 7.5,
    borderRadius: 8,
    gap: 4,
  },
  manageBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#ffffff',
  },

  // Full Details Modal Tabs & Styles
  loanDetailTypeIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubTabsRow: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 3,
    marginTop: 10,
    marginBottom: 4,
  },
  modalSubTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  modalSubTabBtnActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  modalSubTabText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748b',
  },
  modalSubTabTextActive: {
    color: '#0f172a',
    fontWeight: '900',
  },
  detailSectionBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12,
    marginBottom: 4,
  },
  detailSectionHeader: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 6,
    marginBottom: 8,
    letterSpacing: 0.3,
  },
  detailGridTwoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  detailGridField: {
    width: '48%',
    marginBottom: 6,
  },
  detailGridFieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
  },
  detailGridFieldValue: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 2,
  },
  detailGridFieldValueHighlight: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#059669',
    marginTop: 2,
  },
  detailBoxNoteText: {
    fontSize: 11.5,
    color: '#334155',
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    lineHeight: 16,
  },
  docViewerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  docViewerIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docViewerTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  docViewerSub: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 1,
  },
  userCardName: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0f172a',
  },
  userCardMobile: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
    marginTop: 1,
  },
  kycStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  kycStatusText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 10,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '600',
  },
  closeBtn: {
    padding: 4,
  },
  modalSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    padding: 10,
    borderRadius: 10,
    marginBottom: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: '#86efac',
  },
  modalSuccessText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803d',
  },
  inputGroupLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
    marginTop: 10,
    marginBottom: 6,
  },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  statusOptionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  statusOptionPillActive: {
    backgroundColor: '#075665',
    borderColor: '#075665',
  },
  statusOptionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  statusOptionTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  modalInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    padding: 10,
    fontSize: 12.5,
    color: '#0f172a',
    textAlignVertical: 'top',
  },
  modalBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
  },
  modalCancelText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#475569',
  },
  modalSaveBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16a34a',
    paddingVertical: 11,
    borderRadius: 10,
    gap: 6,
    shadowColor: '#16a34a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  modalSaveText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },
  docItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    gap: 10,
  },
  docItemIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  docItemTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
  },
  docItemSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  docItemOpenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284c7',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    gap: 4,
  },
  docItemOpenBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  imageModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'space-between',
  },
  imageModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 48 : 24,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  imageModalTitle: {
    flex: 1,
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    marginRight: 12,
  },
  imageModalBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  fullPreviewImage: {
    width: '100%',
    height: '100%',
  },
  userRegistrationDateBadge: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  userAvatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  userAvatarText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
  },
  detailActionToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    marginBottom: 6,
  },
  quickActionPill: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
  },
  quickActionText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  userDetailTabsBar: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 3,
    marginBottom: 10,
    gap: 2,
  },
  userDetailTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 8,
    gap: 4,
  },
  userDetailTabBtnActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  userDetailTabText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  userDetailTabTextActive: {
    color: '#0f172a',
    fontWeight: '800',
  },
  detailCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12,
  },
  detailCardHeader: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 4,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
  },
  detailLabelText: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '600',
  },
  detailDataValue: {
    fontSize: 12,
    color: '#0f172a',
    fontWeight: '700',
    maxWidth: '60%',
    textAlign: 'right',
  },
  detailHighlightValue: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '800',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  innerAppItemCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
  },
  innerDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 10,
  },
  kycToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
    marginTop: 4,
  },
  kycToggleText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
});
