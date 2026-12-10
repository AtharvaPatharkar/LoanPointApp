import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  calculateEMI,
  calculateTotalInterest,
  calculateTotalPayment,
  formatINR,
} from '../../utils/calculator';
import { LoanType } from '../../types';
import { CustomSlider } from '../common/CustomSlider';

interface EmiCalculatorScreenProps {
  initialLoanType?: LoanType;
  onApplyWithValues?: (amount: number, tenure: number) => void;
}

export const EmiCalculatorScreen: React.FC<EmiCalculatorScreenProps> = ({
  onApplyWithValues,
}) => {
  const [loanAmount, setLoanAmount] = useState<number>(500000);
  const [interestRate, setInterestRate] = useState<number>(10.5);
  const [tenureType, setTenureType] = useState<'years' | 'months'>('years');
  const [tenureYears, setTenureYears] = useState<number>(3);
  const [tenureMonths, setTenureMonths] = useState<number>(36);

  const effectiveMonths = tenureType === 'years' ? tenureYears * 12 : tenureMonths;
  const monthlyEmi = calculateEMI(loanAmount, interestRate, effectiveMonths);
  const totalPayment = calculateTotalPayment(monthlyEmi, effectiveMonths);
  const totalInterest = calculateTotalInterest(loanAmount, totalPayment);

  const handleAmountInput = (text: string) => {
    const num = Number(text.replace(/\D/g, ''));
    if (!Number.isNaN(num)) {
      setLoanAmount(Math.min(10000000, Math.max(0, num)));
    }
  };

  const handleRateInput = (text: string) => {
    const cleaned = text.replace(/[^0-9.]/g, '');
    const num = Number(cleaned);
    if (!Number.isNaN(num)) {
      setInterestRate(Math.min(30, Math.max(0, num)));
    }
  };

  const handleTenureInput = (text: string) => {
    const num = Number(text.replace(/\D/g, ''));
    if (Number.isNaN(num)) return;
    if (tenureType === 'years') {
      setTenureYears(Math.min(30, Math.max(1, num || 1)));
    } else {
      setTenureMonths(Math.min(360, Math.max(1, num || 1)));
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Header Card */}
      <View style={styles.headerCard}>
        <View style={styles.headerIconWrap}>
          <Ionicons name="calculator-outline" size={22} color="#075665" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>EMI Calculator</Text>
          <Text style={styles.headerSubtitle}>
            Calculate your monthly EMI, interest & total payable
          </Text>
        </View>
      </View>

      {/* EMI Summary Card */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>Estimated Monthly EMI</Text>
        <Text style={styles.summaryEmi}>{formatINR(Math.round(monthlyEmi))}</Text>

        <View style={styles.summaryDivider} />

        <View style={styles.summaryRow}>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryColLabel}>Principal</Text>
            <Text style={styles.summaryColValue}>{formatINR(loanAmount)}</Text>
          </View>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryColLabel}>Total Interest</Text>
            <Text style={[styles.summaryColValue, { color: '#fde047' }]}>
              {formatINR(Math.round(totalInterest))}
            </Text>
          </View>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryColLabel}>Total Payable</Text>
            <Text style={styles.summaryColValue}>
              {formatINR(Math.round(totalPayment))}
            </Text>
          </View>
        </View>
      </View>

      {/* Inputs Card */}
      <View style={styles.card}>
        {/* Loan Amount */}
        <View style={styles.inputSection}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Loan Amount</Text>
            <View style={styles.valueBadge}>
              <Text style={styles.valuePrefix}>₹</Text>
              <TextInput
                value={String(loanAmount)}
                onChangeText={handleAmountInput}
                keyboardType="number-pad"
                style={styles.valueInput}
              />
            </View>
          </View>
          <CustomSlider
            min={50000}
            max={10000000}
            step={10000}
            value={loanAmount}
            onValueChange={setLoanAmount}
          />
          <View style={styles.rangeRow}>
            <Text style={styles.rangeText}>₹50K</Text>
            <Text style={styles.rangeText}>₹1 Cr</Text>
          </View>
        </View>

        {/* Interest Rate */}
        <View style={styles.inputSection}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Interest Rate (% p.a.)</Text>
            <View style={styles.valueBadge}>
              <TextInput
                value={String(interestRate)}
                onChangeText={handleRateInput}
                keyboardType="decimal-pad"
                style={styles.valueInput}
              />
              <Text style={styles.valueSuffix}>%</Text>
            </View>
          </View>
          <CustomSlider
            min={5}
            max={24}
            step={0.25}
            value={interestRate}
            onValueChange={setInterestRate}
          />
          <View style={styles.rangeRow}>
            <Text style={styles.rangeText}>5%</Text>
            <Text style={styles.rangeText}>24%</Text>
          </View>
        </View>

        {/* Tenure */}
        <View style={styles.inputSection}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Loan Tenure</Text>
            <View style={styles.tenureControls}>
              <View style={styles.tenureToggle}>
                <TouchableOpacity
                  onPress={() => setTenureType('years')}
                  style={[
                    styles.tenureBtn,
                    tenureType === 'years' && styles.tenureBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.tenureBtnText,
                      tenureType === 'years' && styles.tenureBtnTextActive,
                    ]}
                  >
                    Yr
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setTenureType('months')}
                  style={[
                    styles.tenureBtn,
                    tenureType === 'months' && styles.tenureBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.tenureBtnText,
                      tenureType === 'months' && styles.tenureBtnTextActive,
                    ]}
                  >
                    Mo
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={styles.valueBadge}>
                <TextInput
                  value={String(tenureType === 'years' ? tenureYears : tenureMonths)}
                  onChangeText={handleTenureInput}
                  keyboardType="number-pad"
                  style={[styles.valueInput, { minWidth: 36 }]}
                />
              </View>
            </View>
          </View>
          <CustomSlider
            min={1}
            max={tenureType === 'years' ? 30 : 360}
            step={1}
            value={tenureType === 'years' ? tenureYears : tenureMonths}
            onValueChange={(val) =>
              tenureType === 'years' ? setTenureYears(val) : setTenureMonths(val)
            }
          />
          <View style={styles.rangeRow}>
            <Text style={styles.rangeText}>
              {tenureType === 'years' ? '1 Yr' : '1 Mo'}
            </Text>
            <Text style={styles.rangeText}>
              {tenureType === 'years' ? '30 Yrs' : '360 Mos'}
            </Text>
          </View>
        </View>

        {onApplyWithValues && (
          <TouchableOpacity
            onPress={() => onApplyWithValues(loanAmount, effectiveMonths)}
            style={styles.applyBtn}
            activeOpacity={0.85}
          >
            <Text style={styles.applyBtnText}>Apply for Loan</Text>
            <Ionicons name="arrow-forward" size={18} color="#ffffff" />
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 24,
    gap: 14,
  },
  headerCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#ecfeff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  summaryCard: {
    backgroundColor: '#075665',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#cbd5e1',
  },
  summaryEmi: {
    fontSize: 30,
    fontWeight: '900',
    color: '#ffffff',
    marginTop: 4,
  },
  summaryDivider: {
    width: '100%',
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginVertical: 14,
  },
  summaryRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryColLabel: {
    fontSize: 11,
    color: '#cbd5e1',
    marginBottom: 2,
  },
  summaryColValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 18,
  },
  inputSection: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e293b',
  },
  valueBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  valuePrefix: {
    fontSize: 13,
    fontWeight: '700',
    color: '#075665',
    marginRight: 2,
  },
  valueSuffix: {
    fontSize: 13,
    fontWeight: '700',
    color: '#075665',
    marginLeft: 2,
  },
  valueInput: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    minWidth: 60,
    textAlign: 'right',
    padding: 0,
  },
  rangeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rangeText: {
    fontSize: 11,
    color: '#64748b',
  },
  tenureControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tenureToggle: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    padding: 2,
  },
  tenureBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tenureBtnActive: {
    backgroundColor: '#075665',
  },
  tenureBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  tenureBtnTextActive: {
    color: '#ffffff',
  },
  applyBtn: {
    backgroundColor: '#075665',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  applyBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },
});
