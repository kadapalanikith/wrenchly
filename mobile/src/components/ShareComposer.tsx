import { MessageCircle } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatPhone, whatsappUrl } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

import { GhostButton, PrimaryButton } from './ui/Buttons';
import { Field } from './ui/Field';
import { Banner } from './ui/Feedback';
import { Text } from './ui/Text';

type Draft = { title: string; text: string; phone: string | null; onSent?: () => void };

/**
 * The garage owner always reviews (and can edit) a message before it leaves the phone.
 * Sends from the garage's own WhatsApp via wa.me; no WhatsApp Business API (PRD G1).
 */
export function useShareComposer() {
  const [draft, setDraft] = useState<Draft | null>(null);
  const open = useCallback((d: Draft) => setDraft(d), []);
  const element = draft ? <Composer draft={draft} onClose={() => setDraft(null)} /> : null;
  return { open, element };
}

function Composer({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState(draft.text);
  const [err, setErr] = useState<string | null>(null);
  async function send() {
    try {
      await Linking.openURL(whatsappUrl(draft.phone, text));
      draft.onSent?.();
      onClose();
    } catch {
      setErr("Couldn't open WhatsApp on this phone. Copy the message and send it yourself.");
    }
  }
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: colors.bgElevated, paddingBottom: space[4] + insets.bottom }]}>
        <Text variant="heading" accessibilityRole="header">
          {draft.title}
        </Text>
        <Text variant="meta" color="secondary">
          To {draft.phone ? formatPhone(draft.phone) : 'a contact you choose'} · Check the message, then send
        </Text>
        <Field.Input multiline value={text} onChangeText={setText} accessibilityLabel="Message" style={{ minHeight: 120, textAlignVertical: 'top' }} />
        {err ? <Banner tone="danger">{err}</Banner> : null}
        <View style={{ flexDirection: 'row', gap: space[3] }}>
          <GhostButton label="Cancel" onPress={onClose} />
          <PrimaryButton label="Send on WhatsApp" style={{ flex: 1 }} icon={<MessageCircle size={20} color={colors.textOnPrimary} />} onPress={send} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: space[4], gap: space[3] },
});
