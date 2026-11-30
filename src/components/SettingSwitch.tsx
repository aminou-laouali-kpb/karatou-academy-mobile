import { Switch, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { colors } from '@/theme/tokens';

/** Ligne de réglage avec un interrupteur (cible ≥ 44 pt, libellé lu par le lecteur d'écran). */
export function SettingSwitch({
  label,
  hint,
  value,
  onValueChange,
  disabled,
  testID,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Card className="min-h-[64px] flex-row items-center gap-3">
      <View className="flex-1 gap-1">
        <Text variant="label">{label}</Text>
        {hint ? <Text variant="meta">{hint}</Text> : null}
      </View>
      <Switch
        testID={testID}
        accessibilityLabel={label}
        accessibilityHint={hint}
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
        trackColor={{ true: colors.blue[500], false: colors.gray[300] }}
      />
    </Card>
  );
}
