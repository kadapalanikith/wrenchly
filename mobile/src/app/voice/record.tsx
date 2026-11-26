import { useMutation } from '@tanstack/react-query';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Keyboard, Mic, Square, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, cancelAnimation } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { Field } from '@/components/ui/Field';
import { Banner, InlineError } from '@/components/ui/Feedback';
import { Text } from '@/components/ui/Text';
import { api, uploadAudio } from '@/lib/api';
import { useTheme } from '@/theme/ThemeProvider';
import { size, space } from '@/theme/tokens';

const MAX_S = 90;

// Smaller than HIGH_QUALITY: mono 16 kHz AAC is enough for speech-to-text and saves data.
const PRESET = { ...RecordingPresets.HIGH_QUALITY, sampleRate: 16000, numberOfChannels: 1, bitRate: 32000, isMeteringEnabled: true };

type Phase = 'ready' | 'denied' | 'recording' | 'uploading' | 'typing';

export default function Record() {
  const { jobId } = useLocalSearchParams<{ jobId?: string }>();
  const { colors: c } = useTheme(); // follows the active theme (was forced dark)
  const recorder = useAudioRecorder(PRESET);
  const state = useAudioRecorderState(recorder, 100);
  const [phase, setPhase] = useState<Phase>('ready');
  const [typed, setTyped] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const ring = useSharedValue(0);
  const quietSince = useRef<number | null>(null);

  useEffect(() => {
    (async () => {
      const p = await requestRecordingPermissionsAsync();
      if (!p.granted) setPhase('denied');
      else await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
    })();
  }, []);

  useEffect(() => {
    if (phase === 'recording' && !reduce) ring.value = withRepeat(withTiming(1, { duration: 1200 }), -1, false);
    else {
      cancelAnimation(ring);
      ring.value = 0;
    }
  }, [phase, reduce, ring]);
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + ring.value * 0.35 }], opacity: 0.55 * (1 - ring.value) }));

  const seconds = Math.floor((state.durationMillis ?? 0) / 1000);
  const level = state.metering ?? -160; // dBFS, -160 when unavailable
  // Mirrors the native recorder's metering (external state) into a UI hint.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (phase !== 'recording') return;
    if (level < -50) {
      quietSince.current ??= Date.now();
      if (Date.now() - quietSince.current > 3000) setHint("We can't hear you. Hold the phone closer.");
    } else {
      quietSince.current = null;
      setHint(null);
    }
    if (seconds === 80) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
    if (seconds >= MAX_S) stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, seconds, phase]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const submit = useMutation({
    mutationFn: async (input: { uri?: string | null; durationS: number; transcript?: string }) => {
      const d = await api<{ draft_id: string; upload_url: string }>('POST', '/voice/drafts', { duration_s: Math.max(1, input.durationS), job_card_id: jobId ?? null });
      if (input.transcript === undefined) {
        if (!input.uri) throw new Error('No recording file');
        await uploadAudio(d.upload_url, input.uri);
        await api('POST', `/voice/drafts/${d.draft_id}/submit`, {});
      } else {
        await api('POST', `/voice/drafts/${d.draft_id}/submit`, { dev_transcript: input.transcript });
      }
      return d.draft_id;
    },
    onSuccess: (draftId) => router.replace({ pathname: '/voice/[id]', params: { id: draftId } }),
    onError: () => setPhase('ready'),
  });

  async function start() {
    setHint(null);
    await recorder.prepareToRecordAsync();
    recorder.record();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    setPhase('recording');
  }

  async function stop() {
    const dur = (state.durationMillis ?? 0) / 1000;
    await recorder.stop();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    if (dur < 2) {
      setPhase('ready');
      setHint('That was too short. Tap and speak for a few seconds.');
      return;
    }
    setPhase('uploading');
    submit.mutate({ uri: recorder.uri, durationS: dur });
  }

  async function cancel() {
    if (phase === 'recording') await recorder.stop();
    router.back();
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bgApp }}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" onPress={cancel} style={styles.topBtn} hitSlop={8}>
          <X size={22} color={c.textPrimary} />
          <Text variant="label" style={{ color: c.textPrimary }}>Cancel</Text>
        </Pressable>
        {phase !== 'typing' ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Type the note instead" onPress={() => setPhase('typing')} disabled={phase === 'recording' || phase === 'uploading'} style={styles.topBtn} hitSlop={8}>
            <Keyboard size={20} color={c.textSecondary} />
            <Text variant="meta" style={{ color: c.textSecondary }}>Type instead</Text>
          </Pressable>
        ) : null}
      </View>

      {phase === 'typing' ? (
        <View style={{ padding: space[4], gap: space[3], flex: 1 }}>
          <Text variant="heading" style={{ color: c.textPrimary }}>Type the job note</Text>
          <Text variant="body" style={{ color: c.textSecondary }}>Write it the way you'd say it. You'll check everything before saving.</Text>
          <Field.Input multiline value={typed} onChangeText={setTyped} accessibilityLabel="Job note" placeholder="AP 39 AB 1234 Classic 350, engine oil change, brake shoe, labour 500" style={{ minHeight: 140, textAlignVertical: 'top' }} />
          <InlineError error={submit.error} />
          <View style={{ flexDirection: 'row', gap: space[3] }}>
            <SecondaryButton label="Back" onPress={() => setPhase('ready')} />
            <PrimaryButton label="Fill job card" style={{ flex: 1 }} disabled={typed.trim().length < 3} loading={submit.isPending} onPress={() => submit.mutate({ durationS: 1, transcript: typed.trim() })} />
          </View>
        </View>
      ) : (
        <>
          <View style={{ paddingHorizontal: space[5], gap: space[1] }}>
            <Text variant="meta" style={{ color: c.textSecondary }}>{jobId ? 'Say what work was done on this bike' : 'Say the bike number, model and the work done'}</Text>
            <Text variant="body" style={{ color: c.textSecondary }}>“AP 39 AB 1234, Classic 350, engine oil change, brake shoe, labour 500”</Text>
          </View>
          <View style={styles.center} accessibilityLiveRegion="polite">
            {phase === 'denied' ? (
              <View style={{ gap: space[3], paddingHorizontal: space[4] }}>
                <Banner tone="warning">Wrenchly needs the microphone to take voice jobs.</Banner>
                <PrimaryButton label="Open settings" onPress={() => Linking.openSettings()} />
                <SecondaryButton label="Type instead" onPress={() => setPhase('typing')} />
              </View>
            ) : (
              <>
                <Text variant="display" style={{ color: phase === 'recording' && seconds >= 80 ? c.warningFg : c.textPrimary, fontSize: 56, lineHeight: 62 }} accessibilityLabel={`${seconds} seconds recorded`}>
                  {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
                </Text>
                <View style={styles.levels} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  {[0.5, 0.8, 1, 0.75, 0.45].map((k, i) => {
                    const norm = phase === 'recording' ? Math.max(0.08, Math.min(1, (level + 60) / 60)) : 0.08;
                    return <View key={i} style={{ width: 10, height: 8 + 56 * norm * k, borderRadius: 5, backgroundColor: c.primary }} />;
                  })}
                </View>
                <View style={{ width: 160, height: 160, alignItems: 'center', justifyContent: 'center' }}>
                  <Animated.View style={[styles.ring, { borderColor: c.primary }, ringStyle]} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={phase === 'recording' ? 'Stop recording' : 'Start recording'}
                    disabled={phase === 'uploading'}
                    onPress={phase === 'recording' ? stop : start}
                    style={({ pressed }) => [styles.mic, { backgroundColor: c.buttonPrimaryBg, opacity: pressed || phase === 'uploading' ? 0.8 : 1 }]}>
                    {phase === 'recording' ? <Square size={40} color={c.textOnPrimary} fill={c.textOnPrimary} /> : <Mic size={48} color={c.textOnPrimary} />}
                  </Pressable>
                </View>
                <Text variant="heading" style={{ color: c.textPrimary }}>
                  {phase === 'recording' ? 'Tap to finish' : phase === 'uploading' ? 'Uploading…' : 'Tap to start'}
                </Text>
                {hint ? <Text variant="body" style={{ color: c.warningFg, textAlign: 'center', paddingHorizontal: space[4] }}>{hint}</Text> : null}
                {submit.error ? <View style={{ paddingHorizontal: space[4], alignSelf: 'stretch' }}><InlineError error={submit.error} /></View> : null}
              </>
            )}
          </View>
          <Text variant="meta" style={{ color: c.textSecondary, textAlign: 'center', padding: space[4] }}>Stops by itself at 1:30. Nothing is saved as a job until you check it.</Text>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: space[2] },
  topBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: space[2] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[5] },
  levels: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 64 },
  ring: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 3 },
  mic: { width: size.micLg, height: size.micLg, borderRadius: size.micLg / 2, alignItems: 'center', justifyContent: 'center' },
});
