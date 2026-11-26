import { Minus, Plus } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

import { Text } from './ui/Text';

function StepBtn({ label, Icon, onPress }: { label: string; Icon: typeof Plus; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={22} color={colors.primary} />
    </Pressable>
  );
}

export function QtyStepper({ value, onChange, step = 1 }: { value: number; onChange: (n: number) => void; step?: number }) {
  const bump = (d: number) => onChange(Math.max(step, Math.round((value + d) * 1000) / 1000));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[4] }} accessibilityLabel={`Quantity ${value}`}>
      <StepBtn label="Less" Icon={Minus} onPress={() => bump(-step)} />
      <Text variant="plateMd" style={{ minWidth: 48, textAlign: 'center' }}>
        {value}
      </Text>
      <StepBtn label="More" Icon={Plus} onPress={() => bump(step)} />
    </View>
  );
}

