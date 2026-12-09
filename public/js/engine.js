/**
 * NovaCalc - Calculation Engine
 * High-accuracy, offline mathematical expression tokenizer, parser (Shunting-Yard algorithm),
 * and evaluator. No eval() used.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NovaEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Constants
  const PI = Math.PI;
  const E = Math.E;

  // Tolerance for floating point cleanups
  const EPSILON = 1e-12;

  /**
   * Helper to clean floating-point rounding errors
   */
  function cleanFloat(val) {
    if (Math.abs(val) < EPSILON) return 0;
    const rounded = Math.round(val);
    if (Math.abs(val - rounded) < EPSILON) return rounded;
    const halfRounded = Math.round(val * 2) / 2;
    if (Math.abs(val - halfRounded) < EPSILON) return halfRounded;
    return val;
  }

  /**
   * Degrees to Radians
   */
  function degToRad(deg) {
    return (deg * Math.PI) / 180;
  }

  /**
   * Radians to Degrees
   */
  function radToDeg(rad) {
    return (rad * 180) / Math.PI;
  }

  /**
   * Safe Factorial
   */
  function factorial(n) {
    if (n < 0) {
      throw new Error('Error: Cannot calculate factorial of negative number');
    }
    if (!Number.isInteger(n)) {
      throw new Error('Error: Factorial requires a whole number');
    }
    if (n > 170) {
      throw new Error('Error: Factorial overflow (max 170!)');
    }
    if (n === 0 || n === 1) return 1;
    let res = 1;
    for (let i = 2; i <= n; i++) {
      res *= i;
    }
    return res;
  }

  /**
   * Mathematical functions with DEG/RAD support
   */
  function evalFunction(name, arg, angleMode) {
    const isDeg = angleMode === 'DEG';
    switch (name.toLowerCase()) {
      case 'sin': {
        if (isDeg) {
          const norm = ((arg % 360) + 360) % 360;
          if (norm === 0 || norm === 180) return 0;
          if (norm === 90) return 1;
          if (norm === 270) return -1;
          if (norm === 30 || norm === 150) return 0.5;
          if (norm === 210 || norm === 330) return -0.5;
          return cleanFloat(Math.sin(degToRad(norm)));
        }
        return cleanFloat(Math.sin(arg));
      }
      case 'cos': {
        if (isDeg) {
          const norm = ((arg % 360) + 360) % 360;
          if (norm === 90 || norm === 270) return 0;
          if (norm === 0) return 1;
          if (norm === 180) return -1;
          if (norm === 60 || norm === 300) return 0.5;
          if (norm === 120 || norm === 240) return -0.5;
          return cleanFloat(Math.cos(degToRad(norm)));
        }
        return cleanFloat(Math.cos(arg));
      }
      case 'tan': {
        if (isDeg) {
          const norm = ((arg % 360) + 360) % 360;
          if (norm === 90 || norm === 270) {
            throw new Error('Error: Tangent undefined at ' + norm + '°');
          }
          if (norm === 0 || norm === 180) return 0;
          if (norm === 45 || norm === 225) return 1;
          if (norm === 135 || norm === 315) return -1;
          return cleanFloat(Math.tan(degToRad(norm)));
        }
        return cleanFloat(Math.tan(arg));
      }
      case 'asin': {
        if (arg < -1 || arg > 1) {
          throw new Error('Error: asin domain is [-1, 1]');
        }
        const rad = Math.asin(arg);
        return isDeg ? cleanFloat(radToDeg(rad)) : cleanFloat(rad);
      }
      case 'acos': {
        if (arg < -1 || arg > 1) {
          throw new Error('Error: acos domain is [-1, 1]');
        }
        const rad = Math.acos(arg);
        return isDeg ? cleanFloat(radToDeg(rad)) : cleanFloat(rad);
      }
      case 'atan': {
        const rad = Math.atan(arg);
        return isDeg ? cleanFloat(radToDeg(rad)) : cleanFloat(rad);
      }
      case 'log': {
        if (arg <= 0) {
          throw new Error('Error: Cannot calculate log of non-positive number');
        }
        return cleanFloat(Math.log10(arg));
      }
      case 'ln': {
        if (arg <= 0) {
          throw new Error('Error: Cannot calculate ln of non-positive number');
        }
        return cleanFloat(Math.log(arg));
      }
      case 'sqrt':
      case '√': {
        if (arg < 0) {
          throw new Error('Error: Cannot calculate square root of negative number');
        }
        return cleanFloat(Math.sqrt(arg));
      }
      case 'cbrt':
      case '∛': {
        return cleanFloat(Math.cbrt(arg));
      }
      case 'abs': {
        return Math.abs(arg);
      }
      case 'exp': {
        const res = Math.exp(arg);
        if (!isFinite(res)) throw new Error('Error: Overflow');
        return cleanFloat(res);
      }
      default:
        throw new Error('Error: Unknown function "' + name + '"');
    }
  }

  /**
   * Token types
   */
  const TokenType = {
    NUMBER: 'NUMBER',
    OPERATOR: 'OPERATOR',
    POSTFIX: 'POSTFIX',
    UNARY_OP: 'UNARY_OP',
    FUNCTION: 'FUNCTION',
    LPAREN: 'LPAREN',
    RPAREN: 'RPAREN',
    COMMA: 'COMMA'
  };

  /**
   * Operator Precedence & Associativity
   */
  const OPERATORS = {
    '!': { prec: 6, assoc: 'left', unary: true, postfix: true },
    '%': { prec: 6, assoc: 'left', unary: true, postfix: true },
    '^': { prec: 5, assoc: 'right' },
    'u-': { prec: 4, assoc: 'right', unary: true },
    'u+': { prec: 4, assoc: 'right', unary: true },
    '*': { prec: 3, assoc: 'left' },
    '/': { prec: 3, assoc: 'left' },
    'mod': { prec: 3, assoc: 'left' },
    '+': { prec: 2, assoc: 'left' },
    '-': { prec: 2, assoc: 'left' }
  };

  /**
   * Tokenize expression string
   */
  function tokenize(expr) {
    // Normalize characters
    const normalized = expr
      .replace(/[\u2212\u2013\u2014]/g, '-') // unicode minus/dashes
      .replace(/[\u00D7\u2715]/g, '*')      // multiplication sign
      .replace(/[\u00F7]/g, '/')            // division sign
      .replace(/π|PI/gi, ' ' + Math.PI + ' ')
      .replace(/\be\b/g, ' ' + Math.E + ' ')
      .replace(/√/g, 'sqrt ')
      .replace(/∛/g, 'cbrt ')
      .replace(/\s+/g, ' ')
      .trim();

    const tokens = [];
    let i = 0;
    const len = normalized.length;

    while (i < len) {
      const ch = normalized[i];

      // Skip whitespace
      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      // Numbers (including decimals and scientific notation like 1e5 or 2.5e-3)
      if (/\d/.test(ch) || (ch === '.' && /\d/.test(normalized[i + 1] || ''))) {
        let numStr = '';
        while (i < len && /[\d.]/.test(normalized[i])) {
          numStr += normalized[i];
          i++;
        }
        // Check for scientific notation exponent
        if (i < len && (normalized[i] === 'e' || normalized[i] === 'E') &&
            /[\d+-]/.test(normalized[i + 1] || '')) {
          numStr += normalized[i];
          i++;
          if (normalized[i] === '+' || normalized[i] === '-') {
            numStr += normalized[i];
            i++;
          }
          while (i < len && /\d/.test(normalized[i])) {
            numStr += normalized[i];
            i++;
          }
        }
        const val = parseFloat(numStr);
        if (isNaN(val)) {
          throw new Error('Error: Invalid number format "' + numStr + '"');
        }
        tokens.push({ type: TokenType.NUMBER, value: val, raw: numStr });
        continue;
      }

      // Parentheses
      if (ch === '(') {
        tokens.push({ type: TokenType.LPAREN, value: '(' });
        i++;
        continue;
      }
      if (ch === ')') {
        tokens.push({ type: TokenType.RPAREN, value: ')' });
        i++;
        continue;
      }

      // Postfix operators: ! and %
      if (ch === '!') {
        tokens.push({ type: TokenType.POSTFIX, value: '!' });
        i++;
        continue;
      }
      if (ch === '%') {
        tokens.push({ type: TokenType.POSTFIX, value: '%' });
        i++;
        continue;
      }

      // Comma
      if (ch === ',') {
        tokens.push({ type: TokenType.COMMA, value: ',' });
        i++;
        continue;
      }

      // Word tokens: functions or 'mod'
      if (/[a-zA-Z]/.test(ch)) {
        let word = '';
        while (i < len && /[a-zA-Z0-9]/.test(normalized[i])) {
          word += normalized[i];
          i++;
        }
        const lower = word.toLowerCase();
        if (lower === 'mod') {
          tokens.push({ type: TokenType.OPERATOR, value: 'mod' });
        } else if (['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'log', 'ln', 'sqrt', 'cbrt', 'abs', 'exp'].includes(lower)) {
          tokens.push({ type: TokenType.FUNCTION, value: lower });
        } else {
          throw new Error('Error: Unrecognized identifier "' + word + '"');
        }
        continue;
      }

      // Standard arithmetic operators: +, -, *, /, ^
      if (['+', '-', '*', '/', '^'].includes(ch)) {
        tokens.push({ type: TokenType.OPERATOR, value: ch });
        i++;
        continue;
      }

      throw new Error('Error: Unexpected character "' + ch + '"');
    }

    return tokens;
  }

  /**
   * Handle implicit multiplication and differentiate unary vs binary operators
   */
  function processTokens(rawTokens) {
    const processed = [];
    const len = rawTokens.length;

    for (let i = 0; i < len; i++) {
      const prev = processed[processed.length - 1];
      const curr = rawTokens[i];

      // Check for implicit multiplication insertion:
      // prev: NUMBER, RPAREN, or POSTFIX
      // curr: LPAREN, FUNCTION, or NUMBER
      if (prev) {
        const prevCanEnd = (prev.type === TokenType.NUMBER ||
                            prev.type === TokenType.RPAREN ||
                            prev.type === TokenType.POSTFIX);
        const currCanStart = (curr.type === TokenType.NUMBER ||
                              curr.type === TokenType.FUNCTION ||
                              curr.type === TokenType.LPAREN);

        if (prevCanEnd && currCanStart) {
          processed.push({ type: TokenType.OPERATOR, value: '*' });
        }
      }

      // Distinguish Unary + and - from binary
      if (curr.type === TokenType.OPERATOR && (curr.value === '-' || curr.value === '+')) {
        const isUnary = !prev ||
          prev.type === TokenType.LPAREN ||
          prev.type === TokenType.OPERATOR ||
          prev.type === TokenType.UNARY_OP;

        if (isUnary) {
          processed.push({
            type: TokenType.UNARY_OP,
            value: curr.value === '-' ? 'u-' : 'u+'
          });
          continue;
        }
      }

      processed.push(curr);
    }

    return processed;
  }

  /**
   * Convert Infix Tokens to Reverse Polish Notation (RPN) via Shunting-Yard
   */
  function toRPN(tokens) {
    const output = [];
    const stack = [];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];

      if (token.type === TokenType.NUMBER) {
        output.push(token);
      } else if (token.type === TokenType.FUNCTION) {
        stack.push(token);
      } else if (token.type === TokenType.POSTFIX) {
        // Postfix operators apply immediately to preceding operand
        output.push(token);
      } else if (token.type === TokenType.UNARY_OP) {
        stack.push(token);
      } else if (token.type === TokenType.OPERATOR) {
        const op1 = token.value;
        const op1Info = OPERATORS[op1];

        while (stack.length > 0) {
          const top = stack[stack.length - 1];
          if (top.type === TokenType.OPERATOR || top.type === TokenType.UNARY_OP) {
            const op2 = top.value;
            const op2Info = OPERATORS[op2];
            const isLeftAssoc = op1Info.assoc === 'left';

            if ((isLeftAssoc && op1Info.prec <= op2Info.prec) ||
                (!isLeftAssoc && op1Info.prec < op2Info.prec)) {
              output.push(stack.pop());
              continue;
            }
          }
          break;
        }
        stack.push(token);
      } else if (token.type === TokenType.LPAREN) {
        stack.push(token);
      } else if (token.type === TokenType.RPAREN) {
        let foundLParen = false;
        while (stack.length > 0) {
          const top = stack.pop();
          if (top.type === TokenType.LPAREN) {
            foundLParen = true;
            break;
          }
          output.push(top);
        }
        if (!foundLParen) {
          throw new Error('Error: Mismatched parentheses');
        }
        if (stack.length > 0 && stack[stack.length - 1].type === TokenType.FUNCTION) {
          output.push(stack.pop());
        }
      }
    }

    while (stack.length > 0) {
      const top = stack.pop();
      if (top.type === TokenType.LPAREN || top.type === TokenType.RPAREN) {
        throw new Error('Error: Mismatched parentheses');
      }
      output.push(top);
    }

    return output;
  }

  /**
   * Evaluate RPN queue
   */
  function evaluateRPN(rpnQueue, angleMode) {
    const stack = [];

    for (let i = 0; i < rpnQueue.length; i++) {
      const token = rpnQueue[i];

      if (token.type === TokenType.NUMBER) {
        stack.push(token.value);
      } else if (token.type === TokenType.POSTFIX) {
        if (stack.length < 1) {
          throw new Error('Error: Missing operand for postfix operator "' + token.value + '"');
        }
        const a = stack.pop();
        if (token.value === '!') {
          stack.push(factorial(a));
        } else if (token.value === '%') {
          stack.push(a / 100);
        }
      } else if (token.type === TokenType.UNARY_OP) {
        if (stack.length < 1) {
          throw new Error('Error: Missing operand for unary operator');
        }
        const a = stack.pop();
        if (token.value === 'u-') {
          stack.push(-a);
        } else {
          stack.push(+a);
        }
      } else if (token.type === TokenType.OPERATOR) {
        if (stack.length < 2) {
          throw new Error('Error: Incomplete expression');
        }
        const b = stack.pop();
        const a = stack.pop();

        switch (token.value) {
          case '+':
            stack.push(cleanFloat(a + b));
            break;
          case '-':
            stack.push(cleanFloat(a - b));
            break;
          case '*':
            stack.push(cleanFloat(a * b));
            break;
          case '/':
            if (b === 0) {
              throw new Error('Error: Cannot divide by zero');
            }
            stack.push(cleanFloat(a / b));
            break;
          case '^': {
            if (a < 0 && !Number.isInteger(b)) {
              throw new Error('Error: Negative base with fractional exponent results in complex number');
            }
            const res = Math.pow(a, b);
            if (isNaN(res)) throw new Error('Error: Invalid power operation');
            stack.push(cleanFloat(res));
            break;
          }
          case 'mod':
            if (b === 0) {
              throw new Error('Error: Cannot modulo by zero');
            }
            stack.push(cleanFloat(a % b));
            break;
          default:
            throw new Error('Error: Unknown operator "' + token.value + '"');
        }
      } else if (token.type === TokenType.FUNCTION) {
        if (stack.length < 1) {
          throw new Error('Error: Missing argument for function "' + token.value + '"');
        }
        const arg = stack.pop();
        stack.push(evalFunction(token.value, arg, angleMode));
      }
    }

    if (stack.length !== 1) {
      throw new Error('Error: Invalid expression structure');
    }

    const result = stack[0];
    if (typeof result !== 'number' || isNaN(result)) {
      throw new Error('Error: Invalid calculation result');
    }

    return result;
  }

  /**
   * Main evaluate function
   * @param {string} expression - The math expression to evaluate
   * @param {string} angleMode - 'DEG' or 'RAD' (default 'DEG')
   * @returns {number} The evaluated result
   */
  function evaluate(expression, angleMode = 'DEG') {
    if (!expression || !expression.trim()) {
      return 0;
    }

    // Auto-balance closing parentheses if needed at end
    let openCount = 0;
    for (let c of expression) {
      if (c === '(') openCount++;
      if (c === ')') openCount--;
    }
    let balancedExpr = expression;
    if (openCount > 0) {
      balancedExpr += ')'.repeat(openCount);
    }

    const rawTokens = tokenize(balancedExpr);
    if (rawTokens.length === 0) return 0;

    const processed = processTokens(rawTokens);
    const rpn = toRPN(processed);
    const result = evaluateRPN(rpn, angleMode);

    return result;
  }

  /**
   * Format number for display
   */
  function formatNumber(num, maxDecimals = 10) {
    if (typeof num !== 'number' || isNaN(num)) return 'Error';
    if (!isFinite(num)) return num > 0 ? 'Infinity' : '-Infinity';

    // Clean very small floating point noise
    if (Math.abs(num) < 1e-12 && num !== 0) {
      return num.toExponential(4);
    }

    // Large numbers -> scientific notation
    if (Math.abs(num) >= 1e12) {
      return num.toExponential(6);
    }

    // Precision rounding
    const rounded = parseFloat(num.toPrecision(12));
    let str = rounded.toString();

    // Check if integer
    if (!str.includes('.') && !str.includes('e')) {
      return str;
    }

    return str;
  }

  return {
    evaluate,
    formatNumber,
    cleanFloat,
    degToRad,
    radToDeg,
    factorial,
    PI,
    E
  };
});
