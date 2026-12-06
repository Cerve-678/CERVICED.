import React from 'react';
import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { memoWhileHidden } from '../components/memoWhileHidden';

type Props = { visible: boolean; title: string; service: string };

function setup(sameWhileHidden?: (prev: Readonly<Props>, next: Readonly<Props>) => boolean) {
  const renders = jest.fn();
  const Inner = (props: Props) => {
    renders(props);
    return props.visible ? <Text>{`${props.title} · ${props.service}`}</Text> : null;
  };
  const Popup = sameWhileHidden ? memoWhileHidden(Inner, sameWhileHidden) : memoWhileHidden(Inner);
  return { renders, Popup };
}

describe('memoWhileHidden', () => {
  it('skips renders while it stays hidden', () => {
    const { renders, Popup } = setup();
    const view = render(<Popup visible={false} title="a" service="x" />);
    view.rerender(<Popup visible={false} title="ab" service="x" />);
    view.rerender(<Popup visible={false} title="abc" service="x" />);
    expect(renders).toHaveBeenCalledTimes(1);
  });

  it('opens with the latest props, and closes normally', () => {
    const { renders, Popup } = setup();
    const view = render(<Popup visible={false} title="a" service="x" />);
    view.rerender(<Popup visible={false} title="abc" service="x" />);
    view.rerender(<Popup visible title="abc" service="x" />);
    expect(screen.getByText('abc · x')).toBeTruthy();
    view.rerender(<Popup visible={false} title="abc" service="x" />);
    expect(renders).toHaveBeenCalledTimes(3);
    expect(screen.queryByText('abc · x')).toBeNull();
  });

  it('re-renders on every change while open', () => {
    const { renders, Popup } = setup();
    const view = render(<Popup visible title="a" service="x" />);
    view.rerender(<Popup visible title="ab" service="x" />);
    expect(renders).toHaveBeenCalledTimes(2);
    expect(screen.getByText('ab · x')).toBeTruthy();
  });

  it('still renders while hidden when a named prop changes, so effects keyed on it run on time', () => {
    const { renders, Popup } = setup((prev, next) => prev.service === next.service);
    const view = render(<Popup visible={false} title="a" service="x" />);
    view.rerender(<Popup visible={false} title="ab" service="x" />);
    expect(renders).toHaveBeenCalledTimes(1);
    view.rerender(<Popup visible={false} title="ab" service="y" />);
    expect(renders).toHaveBeenCalledTimes(2);
  });
});
