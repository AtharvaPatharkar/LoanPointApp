import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  Dimensions,
} from 'react-native';
import {
  Ionicons,
  MaterialCommunityIcons,
  FontAwesome5,
} from '@expo/vector-icons';
import { UserProfile, LoanCategory, LoanType } from '../../types';
import { googleReviewsService, GooglePlaceReviewData } from '../../services/googleReviewsService';
import { dbSyncService } from '../../services/dbSyncService';
import { LoanIcon } from '../common/LoanIcon';

interface HomeScreenProps {
  user?: UserProfile | null;
  categories?: LoanCategory[];
  applications?: any[];
  onSelectCategory: (id: LoanType) => void;
  onNavigate: (screen: string, params?: Record<string, unknown>) => void;
  onOpenCall: () => void;
  onOpenWhatsApp: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  user,
  categories,
  onSelectCategory,
  onNavigate,
}) => {
  const [dbReferrals, setDbReferrals] = useState<any[]>([]);

  useEffect(() => {
    let active = true;
    if (!user?.mobile) {
      setDbReferrals([]);
      return;
    }
    dbSyncService
      .getReferralLeadsByReferrer(user.mobile)
      .then((records) => {
        if (active && Array.isArray(records)) {
          setDbReferrals(records);
        }
      })
      .catch(() => {
        // keep current state on network error
      });
    return () => {
      active = false;
    };
  }, [user?.mobile]);

  const totalReferrals = dbReferrals.length;
  const disbursedReferrals = dbReferrals.filter((r) => r.status === 'Disbursed').length;
  const pendingReferrals = dbReferrals.filter((r) => r.status !== 'Disbursed' && r.status !== 'Rejected').length;
  const totalEarnings = dbReferrals.reduce((sum, r) => {
    const payout = Number(r.payoutAmount ?? r.rewardAmount ?? r.reward ?? 0) || 0;
    return sum + payout;
  }, 0);
  const [reviewData, setReviewData] = useState<GooglePlaceReviewData>(
    googleReviewsService.getVerifiedData()
  );
  const [activeReviewIndex, setActiveReviewIndex] = useState<number>(0);
  const [activeBannerIndex, setActiveBannerIndex] = useState<number>(0);

  const HERO_BANNERS = [
    require('../../../assets/banner/banner-1.jpg'),
    require('../../../assets/banner/banner-2.jpg'),
    require('../../../assets/banner/banner-3.jpg'),
    require('../../../assets/banner/banner-4.jpg'),
    require('../../../assets/banner/banner-5.jpg'),
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveBannerIndex((prev) => (prev + 1) % 5);
    }, 4000);
    return () => clearInterval(timer);
  }, []);
  const [expandedReviews, setExpandedReviews] = useState<Record<string, boolean>>({});

  const toggleExpandReview = (reviewId: string) => {
    setExpandedReviews((prev) => ({
      ...prev,
      [reviewId]: !prev[reviewId],
    }));
  };

  useEffect(() => {
    let isMounted = true;
    googleReviewsService.fetchReviews().then((fetched) => {
      if (isMounted && fetched) {
        setReviewData(fetched);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Sourced 100% from real Google Place details (Place ID: ChIJLy2Wo0HW0TsRiEKAhjtJx9U)
  // Only real verified reviews with rating > 3 stars
  const reviewsList = (reviewData.reviews || []).filter((r) => r.rating > 3);

  const currentReview =
    reviewsList.length > 0
      ? reviewsList[activeReviewIndex % reviewsList.length]
      : reviewData.reviews?.[0] || {
          id: 'placeholder',
          author_name: 'Google Customer',
          relative_time_description: 'Recently',
          rating: 5,
          text: 'Excellent service by Loan Point team.',
        };

  const isCurrentExpanded = Boolean(expandedReviews[currentReview.id]);

  // Auto-rotation timer: rotate reviews one by one every 4.5 seconds
  // Automatically PAUSES when user clicks "..more" to read the full review,
  // and RESUMES when user clicks "Show Less"
  useEffect(() => {
    if (reviewsList.length <= 1 || isCurrentExpanded) return;

    const timer = setInterval(() => {
      setActiveReviewIndex((prev) => (prev + 1) % reviewsList.length);
    }, 4500);

    return () => clearInterval(timer);
  }, [reviewsList.length, isCurrentExpanded]);

  const handlePrevReview = () => {
    setActiveReviewIndex((prev) => (prev > 0 ? prev - 1 : reviewsList.length - 1));
  };

  const handleNextReview = () => {
    setActiveReviewIndex((prev) => (prev + 1) % reviewsList.length);
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scrollContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* 1. Welcome to Loan Point  */}
      <View style={styles.welcomeRow}>
        <Text style={styles.welcomeTitle}>Welcome to Loan Point </Text>
      </View>

      {/* 2. Hero Banner: Need Extra Funds? */}
      <TouchableOpacity
        style={styles.heroBannerImageTouchable}
        onPress={() => onNavigate('top_up_loan')}
        activeOpacity={0.9}
      >
        <Image
          source={HERO_BANNERS[activeBannerIndex]}
          style={[styles.heroFullBannerImage, { width: '100%', height: undefined, aspectRatio: 16 / 9 }]}
          resizeMode="contain"
        />
      </TouchableOpacity>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 6, marginBottom: 4 }}>
        {HERO_BANNERS.map((_, i) => (
          <TouchableOpacity
            key={`ban-dot-${i}`}
            onPress={() => setActiveBannerIndex(i)}
            style={{
              width: activeBannerIndex === i ? 16 : 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: activeBannerIndex === i ? '#075665' : '#cbd5e1',
            }}
          />
        ))}
      </View>

      {/* 3. Our Loan Products Header (Centered, No Explore All) */}
      <View style={[styles.loanProductsHeader, { justifyContent: 'center' }]}>
        <Text style={[styles.loanProductsTitle, { textAlign: 'center' }]}>Our Loan Products</Text>
      </View>

      {/* 4. All 10 Loan Products Grid (Row 1: First 5, Row 2: Second 5) */}
      {[
        [
          { label: 'Personal\nLoan', type: 'personal', onPress: () => onSelectCategory('personal') },
          { label: 'Business\nLoan', type: 'business', onPress: () => onSelectCategory('business') },
          { label: 'Home\nLoan', type: 'home', onPress: () => onSelectCategory('home') },
          { label: 'Mortgage\nLoan', type: 'mortgage', onPress: () => onSelectCategory('mortgage') },
          { label: 'Education\nLoan', type: 'education', onPress: () => onSelectCategory('education') },
        ],
        [
          { label: 'CIBIL\nImprove', type: 'cibil', onPress: () => onNavigate('cibil_services') },
          { label: 'Credit\nCard', type: 'credit_card', onPress: () => onNavigate('credit_cards') },
          { label: 'Agriculture\nLoan', type: 'agriculture', onPress: () => onSelectCategory('agriculture') },
          { label: 'Car\nLoan', type: 'car', onPress: () => onSelectCategory('car') },
          { label: 'Govt\nSubsidy', type: 'mudra', onPress: () => onSelectCategory('mudra') },
        ],
      ].map((rowItems, rowIdx) => (
        <View key={`prod-row-${rowIdx}`} style={[styles.loanProductsRow, { marginBottom: rowIdx === 0 ? 10 : 0 }]}>
          {rowItems.map((item, idx) => (
            <TouchableOpacity
              key={`prod-${rowIdx}-${idx}`}
              style={[styles.loanProductCard, { flex: 1, marginHorizontal: 3 }]}
              onPress={item.onPress}
              activeOpacity={0.8}
            >
              <LoanIcon
                type={item.type as any}
                useAssetImage={true}
                size={32}
                containerSize={42}
                borderRadius={21}
                style={{ marginBottom: 6 }}
              />
              <View style={{ width: '100%', alignItems: 'center' }}>
                {item.label.split('\n').map((line, lineIdx) => (
                  <Text
                    key={`prod-line-${rowIdx}-${idx}-${lineIdx}`}
                    style={styles.loanProductText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.55}
                  >
                    {line}
                  </Text>
                ))}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      ))}

      {/* 5. Google Reviews & Happy Customers Review Section matching reference image */}
      <View style={[styles.reviewsContainerCard, { marginTop: 14 }]}>
        {/* Top Dark Navy Header Strip */}
        <View style={styles.reviewsTopStrip}>
          {/* Left: Gold Laurel Wreath + Google G Logo + Title */}
          <View style={styles.stripLeft}>
            <View style={styles.stripGoogleIconCircle}>
              <Ionicons name="logo-google" size={18} color="#ea4335" />
            </View>
            <View>
              <Text style={styles.stripGoogleText}>Google</Text>
              <Text style={styles.stripReviewsText}>Reviews</Text>
            </View>
          </View>

          <View style={styles.stripDivider} />

          {/* Middle: Review Count */}
          <View style={styles.stripMiddle}>
            <Ionicons name="people" size={15} color="#ffffff" style={{ marginRight: 4 }} />
            <Text style={styles.stripCountText}>
              {reviewData.user_ratings_total.toLocaleString('en-IN')} Reviews
            </Text>
          </View>

          <View style={styles.stripDivider} />

          {/* Right: Star + Average Rating + Gold Laurel Wreath */}
          <View style={styles.stripRight}>
            <Ionicons name="star" size={15} color="#eab308" style={{ marginRight: 4 }} />
            <View>
              <Text style={styles.stripRatingBold}>
                {reviewData.rating.toFixed(1)} / 5.0
              </Text>
              <Text style={styles.stripRatingSub}>Average Rating</Text>
            </View>
          </View>
        </View>

      </View>

      {/* Referral & Earnings Summary Section */}
      <View style={styles.referralSectionCard}>
        <View style={styles.referralHeaderRow}>
          <View style={styles.referralTitleWrap}>
            <Ionicons name="gift-outline" size={18} color="#004aad" />
            <Text style={styles.referralSectionTitle}>Refer & Earn Summary</Text>
          </View>
          <TouchableOpacity onPress={() => onNavigate('refer')} activeOpacity={0.75}>
            <Text style={styles.referralViewAllText}>View All →</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.referralStatsRow}>
          <View style={styles.referralStatBox}>
            <Text style={styles.referralStatValue}>{totalReferrals}</Text>
            <Text style={styles.referralStatLabel}>Total Referrals</Text>
          </View>
          <View style={styles.referralStatDivider} />
          <View style={styles.referralStatBox}>
            <Text style={[styles.referralStatValue, { color: '#15803d' }]}>
              ₹{totalEarnings.toLocaleString('en-IN')}
            </Text>
            <Text style={styles.referralStatLabel}>Total Earnings</Text>
          </View>
          <View style={styles.referralStatDivider} />
          <View style={styles.referralStatBox}>
            <Text style={[styles.referralStatValue, { color: '#0284c7' }]}>{disbursedReferrals}</Text>
            <Text style={styles.referralStatLabel}>Disbursed</Text>
          </View>
        </View>

        <View style={styles.referralFooterRow}>
          <Text style={styles.referralFooterText}>
            In Progress: <Text style={styles.referralFooterBold}>{pendingReferrals}</Text>
          </Text>
          <TouchableOpacity
            style={styles.referNowBtn}
            onPress={() => onNavigate('refer')}
            activeOpacity={0.85}
          >
            <Text style={styles.referNowBtnText}>Refer Now</Text>
          </TouchableOpacity>
        </View>
      </View>

    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContainer: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 28,
  },

  // 1. Welcome to Loan Point 
  welcomeRow: {
    marginBottom: 10,
    marginTop: 4,
  },
  welcomeTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },

  // 2. Hero Banner: Need Extra Funds?
  heroBannerImageTouchable: {
    width: '100%',
    aspectRatio: 2.22,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 16,
    backgroundColor: '#053e92',
    shadowColor: '#0a3875',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 5,
  },
  heroFullBannerImage: {
    width: '100%',
    height: '100%',
  },

  // 3. Our Loan Products Header
  loanProductsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  loanProductsTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  exploreAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exploreAllText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#004aad',
  },

  // 4. Five Loan Product Cards Row
  loanProductsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 16,
  },
  loanProductCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  prodIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  loanProductText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'center',
    lineHeight: 13,
  },

  // 5. Google Reviews & Happy Customers Review Section
  reviewsContainerCard: {
    backgroundColor: '#0a3875',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#facc15', // Golden Yellow Border
    overflow: 'hidden',
    paddingBottom: 0,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },

  // Top Dark Navy Strip
  reviewsTopStrip: {
    backgroundColor: '#0a3875',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  stripLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  laurelImage: {
    width: 18,
    height: 28,
  },
  stripGoogleIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stripGoogleText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#ffffff',
    lineHeight: 13,
  },
  stripReviewsText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#cbd5e1',
    lineHeight: 11,
  },
  stripDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  stripMiddle: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stripCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  stripRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  stripRatingBold: {
    fontSize: 12,
    fontWeight: '900',
    color: '#ffffff',
  },
  stripRatingSub: {
    fontSize: 8.5,
    color: '#cbd5e1',
    fontWeight: '600',
  },

  // Section Title Row
  happyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingTop: 11,
    paddingBottom: 9,
    flexWrap: 'nowrap',
  },
  happyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    flexShrink: 1,
  },
  seeAllGoogleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    marginLeft: 6,
  },
  seeAllGoogleText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#004aad',
    textDecorationLine: 'underline',
  },

  // Review Carousel Row
  reviewCarouselRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 8,
  },
  carouselNavBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  customerCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 10,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  customerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  avatarWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    marginRight: 8,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerAvatar: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#0a3875',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },
  customerDetails: {
    flex: 1,
  },
  customerName: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  reviewTime: {
    fontSize: 9.5,
    color: '#64748b',
    marginLeft: 4,
    fontWeight: '500',
  },
  cardGoogleBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  reviewCommentWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  reviewCommentText: {
    fontSize: 11,
    color: '#334155',
    lineHeight: 15,
    fontWeight: '600',
  },
  moreBtnInline: {
    paddingVertical: 1,
  },
  moreBtnText: {
    fontSize: 11,
    color: '#004aad',
    fontWeight: '800',
  },

  // Carousel Pagination Dots
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    width: 8,
    borderRadius: 4,
    backgroundColor: '#0329e4', // Deep Royal Blue Active Dot matching screenshot
  },
  dotInactive: {
    width: 8,
    borderRadius: 4,
    backgroundColor: '#cbd5e1', // Inactive light grey dot
  },

  // 6. Insurance with Loan Point Strip matching exact design in uploaded screenshot
  insuranceCard: {
    backgroundColor: '#ebfaf0', // Soft pastel mint-green background
    borderRadius: 18,
    borderWidth: 1.2,
    borderColor: '#c6edd0', // Clean mint border
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#16a34a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  umbrellaWatermark: {
    position: 'absolute',
    top: -2,
    right: 48,
    width: 80,
    height: 48,
    opacity: 0.35,
  },
  familyShieldIcon: {
    width: 42,
    height: 42,
    marginRight: 10,
  },
  insuranceContent: {
    flex: 1,
    justifyContent: 'center',
  },
  insuranceTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 2,
  },
  insuranceSubtitle: {
    fontSize: 10.5,
    color: '#475569',
    fontWeight: '500',
  },
  getQuoteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fad805', // Exact vibrant golden-yellow fill
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 20,
    shadowColor: '#ca8a04',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  getQuoteText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#000000',
  },
  referralSectionCard: {
    marginHorizontal: 0,
    marginTop: 14,
    marginBottom: 24,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
  },
  referralHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  referralTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  referralSectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  referralViewAllText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#004aad',
  },
  referralStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  referralStatBox: {
    flex: 1,
    alignItems: 'center',
  },
  referralStatValue: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  referralStatLabel: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '500',
  },
  referralStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#e2e8f0',
  },
  referralFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  referralFooterText: {
    fontSize: 12,
    color: '#475569',
  },
  referralFooterBold: {
    fontWeight: '700',
    color: '#0f172a',
  },
  referNowBtn: {
    backgroundColor: '#004aad',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  referNowBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
});
