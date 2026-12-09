/**
 * NovaCalc - Main Application Entry Point
 */

document.addEventListener('DOMContentLoaded', () => {
  if (window.NovaEngine && window.NovaState && window.NovaUI) {
    window.NovaUI.init(window.NovaEngine, window.NovaState);
  } else {
    console.error('NovaCalc modules failed to load properly.');
  }
});
