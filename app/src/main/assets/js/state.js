/**
 * NovaCalc - State Management Module
 * Manages expression, cursor, evaluated results, memory, history, DEG/RAD, theme, and layout modes.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NovaState = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STORAGE_KEYS = {
    THEME: 'novacalc_theme',
    ANGLE_MODE: 'novacalc_angle_mode',
    LAYOUT_MODE: 'novacalc_layout_mode',
    HISTORY: 'novacalc_history',
    DECIMAL_PLACES: 'novacalc_decimal_places'
  };

  // Initial State
  const state = {
    expression: '',
    cursorPos: 0,
    result: '',
    previewResult: '',
    error: null,
    isEvaluated: false,
    angleMode: 'DEG',
    layoutMode: 'scientific', // 'basic' or 'scientific'
    theme: 'dark', // 'dark', 'light', or 'system'
    memory: 0,
    hasMemory: false,
    history: [],
    decimalPlaces: 10
  };

  const listeners = [];

  function notify() {
    listeners.forEach(fn => {
      try {
        fn(state);
      } catch (e) {
        console.error('State listener error:', e);
      }
    });
  }

  function subscribe(fn) {
    listeners.push(fn);
    return () => {
      const idx = listeners.indexOf(fn);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  }

  // Load persisted settings
  function loadPersisted() {
    try {
      if (typeof localStorage !== 'undefined') {
        const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
        if (savedTheme && ['dark', 'light', 'system'].includes(savedTheme)) {
          state.theme = savedTheme;
        }

        const savedAngle = localStorage.getItem(STORAGE_KEYS.ANGLE_MODE);
        if (savedAngle && ['DEG', 'RAD'].includes(savedAngle)) {
          state.angleMode = savedAngle;
        }

        const savedLayout = localStorage.getItem(STORAGE_KEYS.LAYOUT_MODE);
        if (savedLayout && ['basic', 'scientific'].includes(savedLayout)) {
          state.layoutMode = savedLayout;
        }

        const savedHistory = localStorage.getItem(STORAGE_KEYS.HISTORY);
        if (savedHistory) {
          state.history = JSON.parse(savedHistory);
        }

        const savedDecimals = localStorage.getItem(STORAGE_KEYS.DECIMAL_PLACES);
        if (savedDecimals) {
          state.decimalPlaces = parseInt(savedDecimals, 10) || 10;
        }
      }
    } catch (e) {
      console.warn('LocalStorage unavailable or disabled:', e);
    }
  }

  function saveHistory() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(state.history.slice(0, 50)));
      }
    } catch (e) {
      console.warn('Failed to save history:', e);
    }
  }

  // State actions
  function setExpression(expr, cursor = null) {
    state.expression = expr;
    state.cursorPos = cursor !== null ? cursor : expr.length;
    state.isEvaluated = false;
    state.error = null;
    notify();
  }

  function insertText(text) {
    // If expression was just evaluated and user types a digit or function, start fresh
    // If user types an operator, continue with previous result
    if (state.isEvaluated) {
      const isOperator = ['+', '−', '-', '×', '*', '÷', '/', '^', '%', 'mod'].includes(text);
      if (isOperator && state.result && !state.error) {
        state.expression = state.result + text;
        state.cursorPos = state.expression.length;
      } else {
        state.expression = text;
        state.cursorPos = text.length;
      }
      state.isEvaluated = false;
      state.error = null;
      notify();
      return;
    }

    const before = state.expression.slice(0, state.cursorPos);
    const after = state.expression.slice(state.cursorPos);
    state.expression = before + text + after;
    state.cursorPos += text.length;
    state.error = null;
    notify();
  }

  function deleteBack() {
    if (state.isEvaluated) {
      clearAll();
      return;
    }
    if (state.cursorPos > 0) {
      const before = state.expression.slice(0, state.cursorPos - 1);
      const after = state.expression.slice(state.cursorPos);
      state.expression = before + after;
      state.cursorPos--;
      state.error = null;
      notify();
    }
  }

  function clearAll() {
    state.expression = '';
    state.cursorPos = 0;
    state.result = '';
    state.previewResult = '';
    state.error = null;
    state.isEvaluated = false;
    notify();
  }

  function toggleSign() {
    if (state.isEvaluated && state.result) {
      const val = -parseFloat(state.result);
      state.expression = val.toString();
      state.cursorPos = state.expression.length;
      state.result = val.toString();
      notify();
      return;
    }

    if (!state.expression) {
      state.expression = '-';
      state.cursorPos = 1;
      notify();
      return;
    }

    // If starts with '-', remove it; otherwise prepend '-'
    if (state.expression.startsWith('-')) {
      state.expression = state.expression.slice(1);
      state.cursorPos = Math.max(0, state.cursorPos - 1);
    } else {
      state.expression = '-' + state.expression;
      state.cursorPos++;
    }
    notify();
  }

  function setAngleMode(mode) {
    if (mode === 'DEG' || mode === 'RAD') {
      state.angleMode = mode;
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(STORAGE_KEYS.ANGLE_MODE, mode);
        }
      } catch (e) {}
      notify();
    }
  }

  function toggleAngleMode() {
    setAngleMode(state.angleMode === 'DEG' ? 'RAD' : 'DEG');
  }

  function setLayoutMode(mode) {
    if (mode === 'basic' || mode === 'scientific') {
      state.layoutMode = mode;
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(STORAGE_KEYS.LAYOUT_MODE, mode);
        }
      } catch (e) {}
      notify();
    }
  }

  function setTheme(theme) {
    if (['dark', 'light', 'system'].includes(theme)) {
      state.theme = theme;
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(STORAGE_KEYS.THEME, theme);
        }
      } catch (e) {}
      notify();
    }
  }

  function setDecimalPlaces(n) {
    state.decimalPlaces = n;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEYS.DECIMAL_PLACES, n.toString());
      }
    } catch (e) {}
    notify();
  }

  function setPreview(preview) {
    state.previewResult = preview;
    notify();
  }

  function setResult(res, isSuccess = true) {
    if (isSuccess) {
      state.result = res;
      state.error = null;
      state.isEvaluated = true;

      // Add to history
      const entry = {
        id: Date.now() + '-' + Math.random().toString(36).substr(2, 4),
        expression: state.expression,
        result: res,
        angleMode: state.angleMode,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      state.history.unshift(entry);
      saveHistory();
    } else {
      state.error = res;
      state.result = '';
      state.isEvaluated = false;
    }
    notify();
  }

  // Memory actions
  function memoryClear() {
    state.memory = 0;
    state.hasMemory = false;
    notify();
  }

  function memoryRecall() {
    if (state.hasMemory) {
      insertText(state.memory.toString());
    }
  }

  function memoryAdd(value) {
    const num = parseFloat(value);
    if (!isNaN(num)) {
      state.memory += num;
      state.hasMemory = true;
      notify();
    }
  }

  function memorySubtract(value) {
    const num = parseFloat(value);
    if (!isNaN(num)) {
      state.memory -= num;
      state.hasMemory = true;
      notify();
    }
  }

  // History actions
  function deleteHistoryItem(id) {
    state.history = state.history.filter(item => item.id !== id);
    saveHistory();
    notify();
  }

  function clearHistory() {
    state.history = [];
    saveHistory();
    notify();
  }

  // Initialize
  loadPersisted();

  return {
    getState: () => state,
    subscribe,
    setExpression,
    insertText,
    deleteBack,
    clearAll,
    toggleSign,
    setAngleMode,
    toggleAngleMode,
    setLayoutMode,
    setTheme,
    setDecimalPlaces,
    setPreview,
    setResult,
    memoryClear,
    memoryRecall,
    memoryAdd,
    memorySubtract,
    deleteHistoryItem,
    clearHistory
  };
});
