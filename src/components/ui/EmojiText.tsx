import { Text, type TextProps } from './Text';

/** Texte précédé d'un emoji décoratif, que le lecteur d'écran ne lit pas. */
export function EmojiText({ emoji, children, ...props }: TextProps & { emoji: string; children: string }) {
  return (
    <Text accessibilityLabel={children} {...props}>
      {emoji} {children}
    </Text>
  );
}
