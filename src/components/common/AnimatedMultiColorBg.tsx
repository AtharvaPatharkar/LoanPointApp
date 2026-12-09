import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, Animated, Easing, Dimensions } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Circle, Polygon } from 'react-native-svg';

const { width: W, height: H } = Dimensions.get('window');

/**
 * Multi-color layered background with smooth 3D-style floating/rotating
 * geometric orbs & wireframe accents (60fps native driver).
 */
export const AnimatedMultiColorBg: React.FC = () => {
  const float1 = useRef(new Animated.Value(0)).current;
  const float2 = useRef(new Animated.Value(0)).current;
  const rotate3D = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop1 = Animated.loop(
      Animated.sequence([
        Animated.timing(float1, {
          toValue: 1,
          duration: 6000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(float1, {
          toValue: 0,
          duration: 6000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const loop2 = Animated.loop(
      Animated.sequence([
        Animated.timing(float2, {
          toValue: 1,
          duration: 8000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(float2, {
          toValue: 0,
          duration: 8000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const rotLoop = Animated.loop(
      Animated.timing(rotate3D, {
        toValue: 1,
        duration: 18000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    loop1.start();
    loop2.start();
    rotLoop.start();

    return () => {
      loop1.stop();
      loop2.stop();
      rotLoop.stop();
    };
  }, [float1, float2, rotate3D]);

  const orb1TranslateY = float1.interpolate({ inputRange: [0, 1], outputRange: [-18, 22] });
  const orb1TranslateX = float1.interpolate({ inputRange: [0, 1], outputRange: [-12, 16] });
  const orb2TranslateY = float2.interpolate({ inputRange: [0, 1], outputRange: [20, -24] });
  const orb2TranslateX = float2.interpolate({ inputRange: [0, 1], outputRange: [14, -14] });
  const spin = rotate3D.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={styles.container} pointerEvents="none">
      {/* Multi-color base tint */}
      <View style={styles.baseLayer} />

      {/* Orb 1: Sky Cyan & Deep Petrol */}
      <Animated.View
        style={[
          styles.orbWrap,
          {
            top: -40,
            left: -50,
            transform: [{ translateX: orb1TranslateX }, { translateY: orb1TranslateY }],
          },
        ]}
      >
        <Svg width={260} height={260}>
          <Defs>
            <RadialGradient id="cyanGrad" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#008ecc" stopOpacity="0.18" />
              <Stop offset="100%" stopColor="#008ecc" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="130" cy="130" r="130" fill="url(#cyanGrad)" />
        </Svg>
      </Animated.View>

      {/* Orb 2: Berry Magenta & Royal Indigo */}
      <Animated.View
        style={[
          styles.orbWrap,
          {
            bottom: H * 0.15,
            right: -60,
            transform: [{ translateX: orb2TranslateX }, { translateY: orb2TranslateY }],
          },
        ]}
      >
        <Svg width={280} height={280}>
          <Defs>
            <RadialGradient id="berryGrad" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#c5168d" stopOpacity="0.12" />
              <Stop offset="60%" stopColor="#2d3091" stopOpacity="0.06" />
              <Stop offset="100%" stopColor="#2d3091" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="140" cy="140" r="140" fill="url(#berryGrad)" />
        </Svg>
      </Animated.View>

      {/* 3D Rotating Wireframe Polygon Mesh */}
      <Animated.View
        style={[
          styles.meshWrap,
          {
            top: H * 0.32,
            left: W * 0.5 - 110,
            transform: [{ rotate: spin }, { perspective: 800 }, { rotateX: '35deg' }],
          },
        ]}
      >
        <Svg width={220} height={220} viewBox="0 0 200 200">
          <Polygon
            points="100,15 180,60 180,140 100,185 20,140 20,60"
            fill="none"
            stroke="#075665"
            strokeOpacity="0.07"
            strokeWidth="1.5"
          />
          <Polygon
            points="100,35 160,70 160,130 100,165 40,130 40,70"
            fill="none"
            stroke="#008ecc"
            strokeOpacity="0.08"
            strokeWidth="1.2"
          />
        </Svg>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    zIndex: 0,
  },
  baseLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#f8fafc',
  },
  orbWrap: {
    position: 'absolute',
  },
  meshWrap: {
    position: 'absolute',
  },
});
