/**
 * NovaCalc - User Interface Controller
 * Handles DOM rendering, button interactions, keyboard input, animations,
 * history panel, settings dialog, and responsive layout modes.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NovaUI = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  let Engine, State;

  // DOM Elements cache
  const DOM = {};

  function init(engineRef, stateRef) {
    Engine = engineRef;
    State = stateRef;

    cacheElements();
    setupEventListeners();
    setupKeyboardSupport();
    setupThemeSystem();

    // Subscribe to state changes
    State.subscribe(render);

    // Initial render
    render(State.getState());
  }

  function cacheElements() {
    DOM.app = document.getElementById('novacalc-app');
    DOM.expressionDisplay = document.getElementById('display-expression');
    DOM.resultDisplay = document.getElementById('display-result');
    DOM.errorDisplay = document.getElementById('display-error');
    DOM.degRadToggle = document.getElementById('btn-degrad-toggle');
    DOM.degRadIndicator = document.getElementById('indicator-degrad');
    DOM.memoryIndicator = document.getElementById('indicator-memory');
    DOM.modeToggleBtn = document.getElementById('btn-mode-toggle');
    DOM.historyToggleBtn = document.getElementById('btn-history-toggle');
    DOM.settingsToggleBtn = document.getElementById('btn-settings-toggle');
    DOM.keypadScientific = document.getElementById('keypad-scientific');
    DOM.keypadBasic = document.getElementById('keypad-basic');
    DOM.historyDrawer = document.getElementById('history-drawer');
    DOM.historyList = document.getElementById('history-list');
    DOM.historyOverlay = document.getElementById('history-overlay');
    DOM.btnClearHistory = document.getElementById('btn-clear-history');
    DOM.btnCloseHistory = document.getElementById('btn-close-history');
    DOM.settingsModal = document.getElementById('settings-modal');
    DOM.settingsOverlay = document.getElementById('settings-overlay');
    DOM.btnCloseSettings = document.getElementById('btn-close-settings');
    DOM.themeRadios = document.querySelectorAll('input[name="theme-choice"]');
    DOM.angleRadios = document.querySelectorAll('input[name="angle-choice"]');
    DOM.precisionSelect = document.getElementById('setting-precision');
    DOM.btnRunTests = document.getElementById('btn-run-tests');
    DOM.testResultsModal = document.getElementById('test-results-modal');
    DOM.testResultsContent = document.getElementById('test-results-content');
    DOM.btnCloseTests = document.getElementById('btn-close-tests');
  }

  /**
   * Render display and UI states based on state model
   */
  function render(currentState) {
    // 1. Expression & Cursor
    renderExpression(currentState.expression, currentState.cursorPos);

    // 2. Result or Preview or Error
    if (currentState.error) {
      DOM.errorDisplay.textContent = currentState.error;
      DOM.errorDisplay.classList.remove('hidden');
      DOM.resultDisplay.textContent = '';
      DOM.resultDisplay.classList.remove('is-preview');
    } else if (currentState.isEvaluated && currentState.result) {
      DOM.errorDisplay.classList.add('hidden');
      DOM.resultDisplay.textContent = currentState.result;
      DOM.resultDisplay.classList.remove('is-preview');
      DOM.resultDisplay.classList.add('is-final');
    } else if (currentState.expression) {
      DOM.errorDisplay.classList.add('hidden');
      // Compute live preview safely
      try {
        const previewVal = Engine.evaluate(currentState.expression, currentState.angleMode);
        if (typeof previewVal === 'number' && !isNaN(previewVal) && isFinite(previewVal)) {
          DOM.resultDisplay.textContent = '= ' + Engine.formatNumber(previewVal, currentState.decimalPlaces);
          DOM.resultDisplay.classList.add('is-preview');
          DOM.resultDisplay.classList.remove('is-final');
        } else {
          DOM.resultDisplay.textContent = '';
        }
      } catch (e) {
        // Incomplete expression during typing is normal
        DOM.resultDisplay.textContent = '';
      }
    } else {
      DOM.errorDisplay.classList.add('hidden');
      DOM.resultDisplay.textContent = '0';
      DOM.resultDisplay.classList.remove('is-preview');
      DOM.resultDisplay.classList.remove('is-final');
    }

    // 3. DEG / RAD indicator & buttons
    DOM.degRadIndicator.textContent = currentState.angleMode;
    if (DOM.degRadToggle) {
      DOM.degRadToggle.textContent = currentState.angleMode;
    }

    // 4. Memory indicator
    if (currentState.hasMemory) {
      DOM.memoryIndicator.classList.remove('hidden');
      DOM.memoryIndicator.textContent = 'M';
    } else {
      DOM.memoryIndicator.classList.add('hidden');
    }

    // 5. Layout mode (Basic vs Scientific)
    if (currentState.layoutMode === 'basic') {
      DOM.app.classList.add('mode-basic');
      DOM.app.classList.remove('mode-scientific');
      if (DOM.modeToggleBtn) {
        DOM.modeToggleBtn.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 10h-4v4h-2v-4H7v-2h4V7h2v4h4v2z"/>
          </svg>
          <span>Sci</span>
        `;
        DOM.modeToggleBtn.title = 'Switch to Scientific Mode';
      }
    } else {
      DOM.app.classList.remove('mode-basic');
      DOM.app.classList.add('mode-scientific');
      if (DOM.modeToggleBtn) {
        DOM.modeToggleBtn.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-6 4h4v2h-4V7zm0 4h4v2h-4v-2zm0 4h4v2h-4v-2zM7 7h4v2H7V7zm0 4h4v2H7v-2zm0 4h4v2H7v-2z"/>
          </svg>
          <span>Basic</span>
        `;
        DOM.modeToggleBtn.title = 'Switch to Basic Mode';
      }
    }

    // 6. Theme attribute
    applyTheme(currentState.theme);

    // 7. Render History drawer items if open
    if (!DOM.historyDrawer.classList.contains('closed')) {
      renderHistoryList(currentState.history);
    }
  }

  /**
   * Render expression with visually clean cursor
   */
  function renderExpression(expr, cursorPos) {
    if (!expr) {
      DOM.expressionDisplay.innerHTML = '<span class="placeholder">0</span><span class="cursor"></span>';
      return;
    }

    const before = escapeHTML(expr.slice(0, cursorPos));
    const after = escapeHTML(expr.slice(cursorPos));

    // Prettify operators for display
    const prettifiedBefore = prettifyExpr(before);
    const prettifiedAfter = prettifyExpr(after);

    DOM.expressionDisplay.innerHTML = `${prettifiedBefore}<span class="cursor"></span>${prettifiedAfter}`;

    // Auto-scroll to end so cursor is visible on small screens
    DOM.expressionDisplay.scrollLeft = DOM.expressionDisplay.scrollWidth;
  }

  function prettifyExpr(str) {
    return str
      .replace(/\*/g, '×')
      .replace(/\//g, '÷')
      .replace(/-/g, '−')
      .replace(/sqrt/g, '√')
      .replace(/cbrt/g, '∛');
  }

  function escapeHTML(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /**
   * Setup click/touch handlers for all calculator keypad buttons
   */
  function setupEventListeners() {
    // Keypad event delegation
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;

      // Provide haptic feedback if supported on mobile
      if (typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(10);
        } catch (err) {}
      }

      const action = btn.dataset.action;
      const value = btn.dataset.value;

      handleAction(action, value);
    });

    // Angle mode toggles
    if (DOM.degRadToggle) {
      DOM.degRadToggle.addEventListener('click', () => {
        State.toggleAngleMode();
      });
    }

    // Mode toggle (Scientific vs Basic)
    if (DOM.modeToggleBtn) {
      DOM.modeToggleBtn.addEventListener('click', () => {
        const current = State.getState().layoutMode;
        State.setLayoutMode(current === 'scientific' ? 'basic' : 'scientific');
      });
    }

    // History drawer open/close
    if (DOM.historyToggleBtn) {
      DOM.historyToggleBtn.addEventListener('click', toggleHistoryDrawer);
    }
    if (DOM.btnCloseHistory) {
      DOM.btnCloseHistory.addEventListener('click', closeHistoryDrawer);
    }
    if (DOM.historyOverlay) {
      DOM.historyOverlay.addEventListener('click', closeHistoryDrawer);
    }
    if (DOM.btnClearHistory) {
      DOM.btnClearHistory.addEventListener('click', () => {
        State.clearHistory();
        renderHistoryList([]);
      });
    }

    // Settings modal open/close
    if (DOM.settingsToggleBtn) {
      DOM.settingsToggleBtn.addEventListener('click', openSettingsModal);
    }
    if (DOM.btnCloseSettings) {
      DOM.btnCloseSettings.addEventListener('click', closeSettingsModal);
    }
    if (DOM.settingsOverlay) {
      DOM.settingsOverlay.addEventListener('click', closeSettingsModal);
    }

    // Settings inputs
    DOM.themeRadios.forEach(radio => {
      radio.addEventListener('change', e => {
        if (e.target.checked) State.setTheme(e.target.value);
      });
    });

    DOM.angleRadios.forEach(radio => {
      radio.addEventListener('change', e => {
        if (e.target.checked) State.setAngleMode(e.target.value);
      });
    });

    if (DOM.precisionSelect) {
      DOM.precisionSelect.addEventListener('change', e => {
        State.setDecimalPlaces(parseInt(e.target.value, 10));
      });
    }

    // Automated in-app tests modal
    if (DOM.btnRunTests) {
      DOM.btnRunTests.addEventListener('click', runInAppTestSuite);
    }
    if (DOM.btnCloseTests) {
      DOM.btnCloseTests.addEventListener('click', () => {
        DOM.testResultsModal.classList.add('hidden');
      });
    }
  }

  /**
   * Action dispatcher
   */
  function handleAction(action, value) {
    const currentState = State.getState();

    switch (action) {
      case 'digit':
      case 'decimal':
        State.insertText(value);
        break;

      case 'operator':
        State.insertText(value);
        break;

      case 'function':
        // Functions usually open with parenthesis e.g. sin(
        State.insertText(value + '(');
        break;

      case 'constant':
        State.insertText(value);
        break;

      case 'power-2':
        State.insertText('^2');
        break;

      case 'power-3':
        State.insertText('^3');
        break;

      case 'power-y':
        State.insertText('^');
        break;

      case 'reciprocal':
        // Insert 1/(
        State.insertText('1/(');
        break;

      case 'parenthesis-open':
        State.insertText('(');
        break;

      case 'parenthesis-close':
        State.insertText(')');
        break;

      case 'equals':
        evaluateCurrent();
        break;

      case 'clear':
        State.clearAll();
        break;

      case 'backspace':
        State.deleteBack();
        break;

      case 'toggle-sign':
        State.toggleSign();
        break;

      case 'memory-clear':
        State.memoryClear();
        break;

      case 'memory-recall':
        State.memoryRecall();
        break;

      case 'memory-add': {
        const valToStore = getActiveValue();
        if (valToStore !== null) State.memoryAdd(valToStore);
        break;
      }

      case 'memory-subtract': {
        const valToStore = getActiveValue();
        if (valToStore !== null) State.memorySubtract(valToStore);
        break;
      }

      case 'degrad-toggle':
        State.toggleAngleMode();
        break;

      default:
        console.warn('Unknown action:', action, value);
    }
  }

  function getActiveValue() {
    const st = State.getState();
    if (st.result && st.isEvaluated) {
      return parseFloat(st.result);
    }
    if (st.expression) {
      try {
        return Engine.evaluate(st.expression, st.angleMode);
      } catch (e) {
        return null;
      }
    }
    return 0;
  }

  /**
   * Execute evaluation
   */
  function evaluateCurrent() {
    const st = State.getState();
    if (!st.expression || !st.expression.trim()) return;

    try {
      const rawResult = Engine.evaluate(st.expression, st.angleMode);
      const formatted = Engine.formatNumber(rawResult, st.decimalPlaces);
      State.setResult(formatted, true);
    } catch (err) {
      State.setResult(err.message || 'Error: Invalid calculation', false);
    }
  }

  /**
   * Setup full desktop physical keyboard navigation & shortcuts
   */
  function setupKeyboardSupport() {
    window.addEventListener('keydown', e => {
      // Don't intercept if focus is in an input or modal is open
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        return;
      }

      const key = e.key;

      if (key >= '0' && key <= '9') {
        e.preventDefault();
        State.insertText(key);
      } else if (key === '.') {
        e.preventDefault();
        State.insertText('.');
      } else if (key === '+' || key === '-') {
        e.preventDefault();
        State.insertText(key);
      } else if (key === '*' || key === 'x' || key === 'X') {
        e.preventDefault();
        State.insertText('*');
      } else if (key === '/') {
        e.preventDefault();
        State.insertText('/');
      } else if (key === '(' || key === ')') {
        e.preventDefault();
        State.insertText(key);
      } else if (key === '^') {
        e.preventDefault();
        State.insertText('^');
      } else if (key === '!') {
        e.preventDefault();
        State.insertText('!');
      } else if (key === '%') {
        e.preventDefault();
        State.insertText('%');
      } else if (key === 'Enter' || key === '=') {
        e.preventDefault();
        evaluateCurrent();
      } else if (key === 'Backspace') {
        e.preventDefault();
        State.deleteBack();
      } else if (key === 'Escape') {
        e.preventDefault();
        if (!DOM.historyDrawer.classList.contains('closed')) {
          closeHistoryDrawer();
        } else if (!DOM.settingsModal.classList.contains('hidden')) {
          closeSettingsModal();
        } else {
          State.clearAll();
        }
      }
    });
  }

  /**
   * Theme switcher logic
   */
  function setupThemeSystem() {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', () => {
      if (State.getState().theme === 'system') {
        applyTheme('system');
      }
    });
  }

  function applyTheme(theme) {
    let resolvedTheme = theme;
    if (theme === 'system') {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      resolvedTheme = prefersDark ? 'dark' : 'light';
    }

    document.documentElement.setAttribute('data-theme', resolvedTheme);

    // Update settings radio button
    const matchingRadio = document.querySelector(`input[name="theme-choice"][value="${theme}"]`);
    if (matchingRadio) matchingRadio.checked = true;
  }

  /**
   * History Drawer
   */
  function toggleHistoryDrawer() {
    if (DOM.historyDrawer.classList.contains('closed')) {
      openHistoryDrawer();
    } else {
      closeHistoryDrawer();
    }
  }

  function openHistoryDrawer() {
    DOM.historyDrawer.classList.remove('closed');
    DOM.historyOverlay.classList.remove('hidden');
    renderHistoryList(State.getState().history);
  }

  function closeHistoryDrawer() {
    DOM.historyDrawer.classList.add('closed');
    DOM.historyOverlay.classList.add('hidden');
  }

  function renderHistoryList(history) {
    if (!history || history.length === 0) {
      DOM.historyList.innerHTML = `
        <div class="history-empty">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor" opacity="0.3">
            <path d="M13 3c-4.97 0-9 4.03-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42C8.27 19.99 10.51 21 13 21c4.97 0 9-4.03 9-9s-4.03-9-9-9zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/>
          </svg>
          <p>No calculation history yet</p>
          <span>Calculations appear here as you solve expressions.</span>
        </div>
      `;
      return;
    }

    DOM.historyList.innerHTML = history.map(item => `
      <div class="history-item" data-id="${item.id}">
        <div class="history-item-header">
          <span class="history-time">${item.timestamp}</span>
          <span class="history-badge">${item.angleMode}</span>
          <button class="btn-delete-item" data-delete-id="${item.id}" title="Delete calculation" aria-label="Delete calculation">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
            </svg>
          </button>
        </div>
        <div class="history-item-expr" data-load-expr="${escapeHTML(item.expression)}">
          ${prettifyExpr(escapeHTML(item.expression))}
        </div>
        <div class="history-item-result" data-load-res="${escapeHTML(item.result)}">
          = ${escapeHTML(item.result)}
        </div>
      </div>
    `).join('');

    // Attach click listeners to load expression/result
    DOM.historyList.querySelectorAll('.history-item-expr').forEach(el => {
      el.addEventListener('click', () => {
        State.setExpression(el.dataset.loadExpr);
        closeHistoryDrawer();
      });
    });

    DOM.historyList.querySelectorAll('.history-item-result').forEach(el => {
      el.addEventListener('click', () => {
        State.insertText(el.dataset.loadRes);
        closeHistoryDrawer();
      });
    });

    DOM.historyList.querySelectorAll('[data-delete-id]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        State.deleteHistoryItem(btn.dataset.deleteId);
        renderHistoryList(State.getState().history);
      });
    });
  }

  /**
   * Settings Modal
   */
  function openSettingsModal() {
    DOM.settingsModal.classList.remove('hidden');
    DOM.settingsOverlay.classList.remove('hidden');

    const st = State.getState();
    const themeRadio = document.querySelector(`input[name="theme-choice"][value="${st.theme}"]`);
    if (themeRadio) themeRadio.checked = true;

    const angleRadio = document.querySelector(`input[name="angle-choice"][value="${st.angleMode}"]`);
    if (angleRadio) angleRadio.checked = true;

    if (DOM.precisionSelect) {
      DOM.precisionSelect.value = st.decimalPlaces.toString();
    }
  }

  function closeSettingsModal() {
    DOM.settingsModal.classList.add('hidden');
    DOM.settingsOverlay.classList.add('hidden');
  }

  /**
   * Run All Math Accuracy Tests In-App
   */
  function runInAppTestSuite() {
    const testCases = [
      { name: 'Basic Addition', expr: '2 + 2', mode: 'DEG', expected: '4' },
      { name: 'Basic Subtraction', expr: '10 - 3', mode: 'DEG', expected: '7' },
      { name: 'Basic Multiplication', expr: '5 * 6', mode: 'DEG', expected: '30' },
      { name: 'Basic Division', expr: '20 / 4', mode: 'DEG', expected: '5' },
      { name: 'Precedence: 2 + 3 × 4', expr: '2 + 3 * 4', mode: 'DEG', expected: '14' },
      { name: 'Precedence: 10 − 2 × 3', expr: '10 - 2 * 3', mode: 'DEG', expected: '4' },
      { name: 'Parentheses: (2 + 3) × 4', expr: '(2 + 3) * 4', mode: 'DEG', expected: '20' },
      { name: 'Parentheses: 2 × (3 + 4)', expr: '2 * (3 + 4)', mode: 'DEG', expected: '14' },
      { name: 'Power: 2²', expr: '2^2', mode: 'DEG', expected: '4' },
      { name: 'Power: 2³', expr: '2^3', mode: 'DEG', expected: '8' },
      { name: 'Power: 2⁵', expr: '2^5', mode: 'DEG', expected: '32' },
      { name: 'Square Root: √16', expr: 'sqrt(16)', mode: 'DEG', expected: '4' },
      { name: 'Square Root: √144', expr: 'sqrt(144)', mode: 'DEG', expected: '12' },
      { name: 'Prompt Example: sin(30) + √(25)', expr: 'sin(30) + sqrt(25)', mode: 'DEG', expected: '5.5' },
      { name: 'Factorial: 5!', expr: '5!', mode: 'DEG', expected: '120' },
      { name: 'Factorial: 0!', expr: '0!', mode: 'DEG', expected: '1' },
      { name: 'Trig DEG: sin(30)', expr: 'sin(30)', mode: 'DEG', expected: '0.5' },
      { name: 'Trig DEG: cos(60)', expr: 'cos(60)', mode: 'DEG', expected: '0.5' },
      { name: 'Trig DEG: tan(45)', expr: 'tan(45)', mode: 'DEG', expected: '1' },
      { name: 'Trig RAD: sin(π/2)', expr: 'sin(PI/2)', mode: 'RAD', expected: '1' },
      { name: 'Trig RAD: cos(π)', expr: 'cos(PI)', mode: 'RAD', expected: '-1' },
      { name: 'Trig RAD: sin(π/6)', expr: 'sin(PI/6)', mode: 'RAD', expected: '0.5' },
      { name: 'Logarithm: log(100)', expr: 'log(100)', mode: 'DEG', expected: '2' },
      { name: 'Natural Log: ln(e)', expr: 'ln(e)', mode: 'DEG', expected: '1' },
      { name: 'Implicit Multiplication: 2(3)', expr: '2(3)', mode: 'DEG', expected: '6' },
      { name: 'Percentage: 50%', expr: '50%', mode: 'DEG', expected: '0.5' },
      { name: 'Modulo: 10 mod 3', expr: '10 mod 3', mode: 'DEG', expected: '1' },
      { name: 'Absolute Value: abs(-15)', expr: 'abs(-15)', mode: 'DEG', expected: '15' },
      { name: 'Cube Root: ∛27', expr: 'cbrt(27)', mode: 'DEG', expected: '3' },
      { name: 'Cube Root: ∛(-8)', expr: 'cbrt(-8)', mode: 'DEG', expected: '-2' },
      { name: 'Reciprocal: 1/4', expr: '1/4', mode: 'DEG', expected: '0.25' }
    ];

    let passedCount = 0;
    const results = testCases.map(t => {
      try {
        const val = Engine.evaluate(t.expr, t.mode);
        const formatted = Engine.formatNumber(val);
        const pass = Math.abs(parseFloat(formatted) - parseFloat(t.expected)) < 1e-9;
        if (pass) passedCount++;
        return { ...t, actual: formatted, pass };
      } catch (err) {
        return { ...t, actual: 'ERROR: ' + err.message, pass: false };
      }
    });

    // Error cases verification
    const errorTestCases = [
      { name: 'Division by Zero', expr: '5 / 0', mode: 'DEG', expectedErr: 'Cannot divide by zero' },
      { name: 'Square Root of Negative', expr: 'sqrt(-1)', mode: 'DEG', expectedErr: 'Cannot calculate square root' },
      { name: 'Logarithm of Negative', expr: 'log(-10)', mode: 'DEG', expectedErr: 'Cannot calculate log' },
      { name: 'Factorial of Negative', expr: '(-5)!', mode: 'DEG', expectedErr: 'Cannot calculate factorial' }
    ];

    const errorResults = errorTestCases.map(t => {
      try {
        Engine.evaluate(t.expr, t.mode);
        return { ...t, actual: 'Did not throw error', pass: false };
      } catch (err) {
        const pass = err.message.includes(t.expectedErr);
        if (pass) passedCount++;
        return { ...t, actual: err.message, pass };
      }
    });

    const totalTests = testCases.length + errorTestCases.length;

    let html = `
      <div class="test-summary ${passedCount === totalTests ? 'all-passed' : 'has-failures'}">
        <h3>${passedCount === totalTests ? 'All Tests Passed Successfully' : 'Some Tests Failed'}</h3>
        <p>${passedCount} / ${totalTests} mathematical verification tests passed.</p>
      </div>
      <div class="test-table-wrapper">
        <table class="test-table">
          <thead>
            <tr>
              <th>Status</th>
              <th>Test Case</th>
              <th>Expression</th>
              <th>Expected</th>
              <th>Actual</th>
            </tr>
          </thead>
          <tbody>
    `;

    results.forEach(r => {
      html += `
        <tr class="${r.pass ? 'row-pass' : 'row-fail'}">
          <td><span class="status-badge ${r.pass ? 'badge-pass' : 'badge-fail'}">${r.pass ? 'PASS' : 'FAIL'}</span></td>
          <td>${r.name}</td>
          <td><code>${escapeHTML(r.expr)}</code></td>
          <td><code>${r.expected}</code></td>
          <td><code>${r.actual}</code></td>
        </tr>
      `;
    });

    errorResults.forEach(r => {
      html += `
        <tr class="${r.pass ? 'row-pass' : 'row-fail'}">
          <td><span class="status-badge ${r.pass ? 'badge-pass' : 'badge-fail'}">${r.pass ? 'PASS' : 'FAIL'}</span></td>
          <td>${r.name}</td>
          <td><code>${escapeHTML(r.expr)}</code></td>
          <td><code>[Error] ${r.expectedErr}</code></td>
          <td><code>${escapeHTML(r.actual)}</code></td>
        </tr>
      `;
    });

    html += `
          </tbody>
        </table>
      </div>
    `;

    DOM.testResultsContent.innerHTML = html;
    DOM.testResultsModal.classList.remove('hidden');
  }

  return {
    init,
    render,
    handleAction
  };
});
