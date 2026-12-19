// react-native-web ships no types. Only what src/web/WebText.tsx imports.
declare module 'react-native-web/dist/exports/Text' {
  import type { ForwardRefExoticComponent, RefAttributes } from 'react';
  import type { TextProps } from 'react-native';
  const Text: ForwardRefExoticComponent<TextProps & RefAttributes<HTMLElement>>;
  export default Text;
}
declare module 'react-native-web/dist/exports/StyleSheet' {
  const StyleSheet: { flatten: (style: unknown) => object | undefined };
  export default StyleSheet;
}
