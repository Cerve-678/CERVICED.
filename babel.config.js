/* global __dirname */ // Babel loads this file with Node's globals.
const path = require('path');

// The React Compiler memoises components for us, so a screen re-rendering
// doesn't redraw every card and row inside it that didn't change. It is on
// for these folders only (app.json experiments.reactCompiler switches it on;
// `sources` narrows it). They hold the cards, rows and page styles every big
// screen draws, and most of their components follow the Rules of React.
// The screens themselves aren't in yet: nearly all of them read refs during
// render (the `useRef(new Animated.Value()).current` pattern), so the
// compiler would skip them anyway. Add a folder here once its components
// compile cleanly (`npx eslint <folder>` shows no react-hooks warnings).
// Anything the compiler can't prove safe it leaves as it was.
const COMPILED_FOLDERS = ['src/features/', 'src/components/'].map(folder => path.join(__dirname, folder));
const compiles = filename => typeof filename === 'string' && COMPILED_FOLDERS.some(folder => filename.startsWith(folder));

module.exports = function (api) {
  api.cache(true);
  // Metro tells babel-preset-expo the compiler is on (from app.json); Jest
  // doesn't, so tests add the plugin themselves and run the same compiled
  // code the app does.
  const isTest = process.env.NODE_ENV === 'test';
  return {
    presets: [['babel-preset-expo', { 'react-compiler': { sources: compiles } }]],
    plugins: [
      ...(isTest ? [['babel-plugin-react-compiler', { sources: compiles, target: '19' }]] : []),
      'react-native-worklets/plugin',
    ],
  };
};
