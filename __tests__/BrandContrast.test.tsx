import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import LoginScreen from '../screens/LoginScreen';
import SignUpScreen from '../screens/SignUpScreen';
import CategoryPicker from '../components/CategoryPicker';
import AppIcon from '../components/AppIcon';
import { lightColors, darkColors } from '../constants/colors';
let mockMode: 'light' | 'dark' = 'light';
jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    mode: mockMode,
    colors:
      mockMode === 'light'
        ? require('../constants/colors').lightColors
        : require('../constants/colors').darkColors,
  }),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));
function luminance(hex: string) {
  const channels = hex
    .replace('#', '')
    .match(/../g)!
    .map(value => parseInt(value, 16) / 255)
    .map(value =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
    );
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(foreground: string, background: string) {
  const a = luminance(foreground),
    b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
test.each(['light', 'dark'] as const)(
  '%s authentication buttons have readable text on the brand fill',
  async mode => {
    mockMode = mode;
    for (const [Screen, label] of [
      [LoginScreen, 'Login'],
      [SignUpScreen, 'Create Account'],
    ] as const) {
      let screen!: Renderer.ReactTestRenderer;
      await act(async () => {
        screen = Renderer.create(<Screen />);
      });
      const button = screen.root
        .findAllByType(TouchableOpacity)
        .find(node =>
          node.findAllByType(Text).some(text => text.props.children === label),
        )!;
      const text = button
        .findAllByType(Text)
        .find(node => node.props.children === label)!;
      expect(
        contrast(
          StyleSheet.flatten(text.props.style).color,
          StyleSheet.flatten(button.props.style).backgroundColor,
        ),
      ).toBeGreaterThanOrEqual(4.5);
      await act(async () => screen.unmount());
    }
  },
);
test.each(['light', 'dark'] as const)(
  '%s selected Explore category has readable label and caption',
  async mode => {
    mockMode = mode;
    const colors = mode === 'light' ? lightColors : darkColors;
    let screen!: Renderer.ReactTestRenderer;
    await act(async () => {
      screen = Renderer.create(
        <CategoryPicker
          selected="library"
          onSelect={jest.fn()}
          enabled={() => true}
          loading={false}
        />,
      );
    });
    const selected = screen.root
      .findAllByType(TouchableOpacity)
      .find(node => node.props.accessibilityState.selected)!;
    const background = StyleSheet.flatten(selected.props.style).backgroundColor;
    expect(background).toBe(colors.primary);
    for (const text of selected.findAllByType(Text))
      expect(
        contrast(StyleSheet.flatten(text.props.style).color, background),
      ).toBeGreaterThanOrEqual(4.5);
    await act(async () => screen.unmount());
  },
);
test('icons reserve a full glyph line box and do not scale into fixed tab slots', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<AppIcon name="home-outline" size={22} />);
  });
  const icon = screen.root.findByType('Icon' as any);
  const style = StyleSheet.flatten(icon.props.style);
  expect(style.lineHeight).toBeGreaterThan(22);
  expect(style.height).toBe(style.lineHeight);
  expect(icon.props.allowFontScaling).toBe(false);
  await act(async () => screen.unmount());
});
