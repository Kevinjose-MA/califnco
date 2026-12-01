// Full-screen image viewer: pinch to zoom, drag to pan, double-tap to zoom in/out.
// Uses Gesture Handler v3 hook API + Reanimated shared values, so all gesture
// math runs on the UI thread (smooth even if JS is busy).
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Modal, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  useExclusiveGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui';

const MAX_SCALE = 4;

export default function ImageLightbox({ uri, visible, onClose, title }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);

  const reset = () => {
    'worklet';
    scale.value = withTiming(1);
    savedScale.value = 1;
    tx.value = withTiming(0);
    ty.value = withTiming(0);
    savedTx.value = 0;
    savedTy.value = 0;
  };

  // Keep the image from being dragged completely off screen.
  const clampTranslation = () => {
    'worklet';
    const maxX = ((scale.value - 1) * width) / 2;
    const maxY = ((scale.value - 1) * height) / 2;
    tx.value = withTiming(Math.min(maxX, Math.max(-maxX, tx.value)));
    ty.value = withTiming(Math.min(maxY, Math.max(-maxY, ty.value)));
    savedTx.value = Math.min(maxX, Math.max(-maxX, tx.value));
    savedTy.value = Math.min(maxY, Math.max(-maxY, ty.value));
  };

  const pinch = usePinchGesture({
    onUpdate: (e) => {
      'worklet';
      scale.value = Math.min(MAX_SCALE, Math.max(0.8, savedScale.value * e.scale));
    },
    onDeactivate: () => {
      'worklet';
      if (scale.value < 1) {
        reset();
      } else {
        savedScale.value = scale.value;
        clampTranslation();
      }
    },
  });

  const pan = usePanGesture({
    averageTouches: true,
    onUpdate: (e) => {
      'worklet';
      if (scale.value <= 1) return; // only pan when zoomed in
      tx.value = savedTx.value + e.translationX;
      ty.value = savedTy.value + e.translationY;
    },
    onDeactivate: () => {
      'worklet';
      clampTranslation();
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onActivate: () => {
      'worklet';
      if (scale.value > 1) {
        reset();
      } else {
        scale.value = withTiming(2.5);
        savedScale.value = 2.5;
      }
    },
  });

  const gesture = useExclusiveGestures(doubleTap, useSimultaneousGestures(pinch, pan));

  const imageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  const close = () => {
    reset();
    onClose();
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={close} statusBarTranslucent>
      {/* Modals render outside the app's root view on Android, so they need their own. */}
      <GestureHandlerRootView style={styles.root}>
        <GestureDetector gesture={gesture}>
          <Animated.View style={[styles.stage, imageStyle]}>
            <Image source={uri} style={{ width, height: height * 0.8 }} contentFit="contain" />
          </Animated.View>
        </GestureDetector>
        <Pressable
          onPress={close}
          hitSlop={12}
          accessibilityLabel="Close image"
          style={[styles.close, { top: insets.top + 12 }]}>
          <Ionicons name="close" size={26} color="#0F1B2D" />
        </Pressable>
        <AppText size="sm" style={[styles.hint, { bottom: insets.bottom + 24 }]}>
          {title ? `${title}\n` : ''}Pinch or double-tap to zoom
        </AppText>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  close: {
    position: 'absolute',
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EEF4FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { position: 'absolute', alignSelf: 'center', textAlign: 'center', color: '#5B6B80' },
});
