import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// The MediaPipe packages are plain scripts that add their classes to `this`
// and export nothing. Run each one with an object as `this`, then export the
// class the app imports from it.
const mediapipeClasses = {
  '@mediapipe/face_mesh': 'FaceMesh',
  '@mediapipe/camera_utils': 'Camera',
};

const mediapipeExports = {
  name: 'mediapipe-exports',
  transform: {
    filter: { id: /\/@mediapipe\/(face_mesh|camera_utils)\/\w+\.js/ },
    handler(code, id) {
      const [, packageName] = id.match(/\/(@mediapipe\/\w+)\//);
      const className = mediapipeClasses[packageName];
      return {
        code: `const script = {};
(function () {
${code}
}).call(script);
export const ${className} = script.${className};`,
        map: null,
      };
    },
  },
};

export default defineConfig({
  base: '/Analyze-Watching/',
  plugins: [react(), mediapipeExports],
  build: { outDir: 'build' },
  // Without this the dev server bundles these packages before the plugin runs.
  optimizeDeps: { exclude: Object.keys(mediapipeClasses) },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
  },
});
