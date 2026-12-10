import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
  Modal,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { UserProfile } from '../../types';
import { cityLocationService, CityResultItem } from '../../services/cityLocationService';

interface CibilServicesScreenProps {
  user: UserProfile | null;
  onRequestConsultation?: () => void;
  onOpenCall?: (phone?: string) => void;
  onOpenWhatsApp?: (phone?: string, text?: string) => void;
}

const CIBIL_REQUIREMENTS = [
  'Improve CIBIL Score',
  'Fix Report Error',
  'Loan Eligibility Check',
  'Other',
];

export const CibilServicesScreen: React.FC<CibilServicesScreenProps> = ({
  user,
  onRequestConsultation,
  onOpenCall,
  onOpenWhatsApp,
}) => {
  const [fullName, setFullName] = useState<string>(user?.name || '');
  const [mobile, setMobile] = useState<string>(user?.mobile || '');
  const [email, setEmail] = useState<string>(user?.email || '');
  const [panNumber, setPanNumber] = useState<string>(user?.panNumber || '');
  const [selectedState, setSelectedState] = useState<string>('');
  const [city, setCity] = useState<string>(user?.city || '');
  const [allCities, setAllCities] = useState<CityResultItem[]>([]);
  const [showStateModal, setShowStateModal] = useState<boolean>(false);
  const [showCityModal, setShowCityModal] = useState<boolean>(false);
  const [stateSearch, setStateSearch] = useState<string>('');
  const [citySearch, setCitySearch] = useState<string>('');
  const [requirement, setRequirement] = useState<string>(CIBIL_REQUIREMENTS[0]);
  const [consentAccepted, setConsentAccepted] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);

  useEffect(() => {
    cityLocationService.fetchCitiesData().then((list: CityResultItem[]) => {
      setAllCities(list || []);
    }).catch(() => {});
  }, []);

  const handleSubmit = () => {
    if (!fullName.trim()) {
      Alert.alert('Required', 'Please enter your full name.');
      return;
    }
    if (!/^\d{10}$/.test(mobile.trim())) {
      Alert.alert('Invalid Mobile', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!consentAccepted) {
      Alert.alert('Consent Required', 'Please accept the consent checkbox to proceed.');
      return;
    }
    setSubmitted(true);
    if (onRequestConsultation) {
      onRequestConsultation();
    }
    Alert.alert(
      'Request Submitted',
      'Our CIBIL advisory team will contact you shortly.'
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Top Hero Banner */}
      <View style={styles.heroBannerImageContainer}>
        <Image
          source={require('../../../assets/inner-banner/cibil-inner.png')}
          style={styles.heroBannerImage}
          resizeMode="contain"
        />
      </View>

      {/* Single-Page Basic Information Form Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardIconWrap}>
            <Ionicons name="speedometer-outline" size={20} color="#075665" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>CIBIL & Credit Assistance</Text>
            <Text style={styles.cardSubtitle}>
              Share your basic details for credit score & eligibility support
            </Text>
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Full Name *</Text>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            placeholder="Enter full name"
            placeholderTextColor="#94a3b8"
            style={styles.input}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Mobile Number *</Text>
          <TextInput
            value={mobile}
            onChangeText={(t) => setMobile(t.replace(/\D/g, '').slice(0, 10))}
            placeholder="10-digit mobile number"
            placeholderTextColor="#94a3b8"
            keyboardType="number-pad"
            maxLength={10}
            style={styles.input}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Email ID (Optional)</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Enter email address"
            placeholderTextColor="#94a3b8"
            keyboardType="email-address"
            autoCapitalize="none"
            style={styles.input}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>PAN Number (Optional)</Text>
          <TextInput
            value={panNumber}
            onChangeText={(t) => setPanNumber(t.toUpperCase().slice(0, 10))}
            placeholder="ABCDE1234F"
            placeholderTextColor="#94a3b8"
            autoCapitalize="characters"
            maxLength={10}
            style={styles.input}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>State</Text>
          <TouchableOpacity
            onPress={() => setShowStateModal(true)}
            style={[styles.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
            activeOpacity={0.8}
          >
            <Text style={{ fontSize: 14, color: selectedState ? '#0f172a' : '#94a3b8' }}>
              {selectedState || 'Select State'}
            </Text>
            <Ionicons name="chevron-down" size={18} color="#64748b" />
          </TouchableOpacity>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>City</Text>
          <TouchableOpacity
            onPress={() => {
              if (!selectedState) {
                Alert.alert('Select State', 'Please select your state first.');
                setShowStateModal(true);
                return;
              }
              setShowCityModal(true);
            }}
            style={[styles.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
            activeOpacity={0.8}
          >
            <Text style={{ fontSize: 14, color: city ? '#0f172a' : '#94a3b8' }}>
              {city || 'Select City'}
            </Text>
            <Ionicons name="chevron-down" size={18} color="#64748b" />
          </TouchableOpacity>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Service Required</Text>
          <View style={styles.chipsWrap}>
            {CIBIL_REQUIREMENTS.map((item) => {
              const active = requirement === item;
              return (
                <TouchableOpacity
                  key={item}
                  onPress={() => setRequirement(item)}
                  style={[styles.chip, active && styles.chipActive]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {item}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <TouchableOpacity
          onPress={() => setConsentAccepted(!consentAccepted)}
          style={styles.consentRow}
          activeOpacity={0.8}
        >
          <Ionicons
            name={consentAccepted ? 'checkbox' : 'square-outline'}
            size={20}
            color={consentAccepted ? '#075665' : '#64748b'}
          />
          <Text style={styles.consentText}>
            I authorize Loan Point to contact me regarding CIBIL & credit advisory services.
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleSubmit}
          style={styles.submitBtn}
          activeOpacity={0.85}
        >
          <Text style={styles.submitBtnText}>
            {submitted ? 'Request Submitted' : 'Request CIBIL Assistance'}
          </Text>
          <Ionicons name="arrow-forward" size={18} color="#ffffff" />
        </TouchableOpacity>

        {(onOpenCall || onOpenWhatsApp) && (
          <View style={styles.quickActionsRow}>
            {onOpenCall && (
              <TouchableOpacity
                onPress={() => onOpenCall()}
                style={styles.secondaryBtn}
                activeOpacity={0.8}
              >
                <Ionicons name="call-outline" size={16} color="#075665" />
                <Text style={styles.secondaryBtnText}>Call Advisor</Text>
              </TouchableOpacity>
            )}
            {onOpenWhatsApp && (
              <TouchableOpacity
                onPress={() =>
                  onOpenWhatsApp(
                    undefined,
                    `Hi Loan Point, I need CIBIL assistance (${requirement}).`
                  )
                }
                style={[styles.secondaryBtn, { borderColor: '#16a34a' }]}
                activeOpacity={0.8}
              >
                <Ionicons name="logo-whatsapp" size={16} color="#16a34a" />
                <Text style={[styles.secondaryBtnText, { color: '#16a34a' }]}>
                  WhatsApp
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {/* State Picker Modal */}
      <Modal visible={showStateModal} animationType="slide" transparent>
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#ffffff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '75%', padding: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a' }}>Select State</Text>
              <TouchableOpacity onPress={() => setShowStateModal(false)}>
                <Ionicons name="close" size={22} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <TextInput
              value={stateSearch}
              onChangeText={setStateSearch}
              placeholder="Search state..."
              placeholderTextColor="#94a3b8"
              style={[styles.input, { marginBottom: 10 }]}
            />
            <FlatList
              data={Array.from(new Set(allCities.map((c) => c.state).filter(Boolean)))
                .sort()
                .filter((st) => st.toLowerCase().includes(stateSearch.trim().toLowerCase()))}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => {
                    setSelectedState(item);
                    setCity('');
                    setCitySearch('');
                    setShowStateModal(false);
                    setShowCityModal(true);
                  }}
                  style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}
                >
                  <Text style={{ fontSize: 14, color: '#0f172a', fontWeight: '600' }}>{item}</Text>
                </TouchableOpacity>
              )}
              keyboardShouldPersistTaps="handled"
            />
          </View>
        </View>
      </Modal>

      {/* City Picker Modal */}
      <Modal visible={showCityModal} animationType="slide" transparent>
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#ffffff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '75%', padding: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a' }}>Select City</Text>
              <TouchableOpacity onPress={() => setShowCityModal(false)}>
                <Ionicons name="close" size={22} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <TextInput
              value={citySearch}
              onChangeText={setCitySearch}
              placeholder="Search city..."
              placeholderTextColor="#94a3b8"
              style={[styles.input, { marginBottom: 10 }]}
            />
            <FlatList
              data={allCities.filter(
                (c) =>
                  (!selectedState || c.state === selectedState) &&
                  c.city.toLowerCase().includes(citySearch.trim().toLowerCase())
              )}
              keyExtractor={(item) => `${item.city}-${item.state}`}
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => {
                    setCity(item.city);
                    setShowCityModal(false);
                  }}
                  style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}
                >
                  <Text style={{ fontSize: 14, color: '#0f172a', fontWeight: '600' }}>{item.city}</Text>
                </TouchableOpacity>
              )}
              keyboardShouldPersistTaps="handled"
            />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 24,
    gap: 14,
  },
  heroBannerImageContainer: {
    width: '100%',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    overflow: 'hidden',
  },
  heroBannerImage: {
    width: '100%',
    height: 150,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  cardIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#ecfeff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
  },
  chipActive: {
    borderColor: '#075665',
    backgroundColor: '#ecfeff',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  chipTextActive: {
    color: '#075665',
    fontWeight: '700',
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 2,
  },
  consentText: {
    flex: 1,
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  submitBtn: {
    backgroundColor: '#075665',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#075665',
    backgroundColor: '#ffffff',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#075665',
  },
});
