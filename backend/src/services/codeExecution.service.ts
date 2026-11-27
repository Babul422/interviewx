import { spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { BadRequestError } from '../errors/AppError.js';

export type SupportedLanguage = 'python' | 'javascript' | 'typescript' | 'cpp' | 'java';

export interface TestCaseInput {
  id?: number;
  name?: string;
  input: string;
  expectedOutput: string;
  args?: any[];
}

export interface TestCaseResult {
  id: number;
  name?: string;
  passed: boolean;
  input: string;
  expected: string;
  actual: string;
  stdout?: string;
  error?: string;
  executionTimeMs: number;
}

export interface ExecutionResult {
  runId: string;
  passedCount: number;
  totalCount: number;
  allPassed: boolean;
  totalExecutionTimeMs: number;
  compileError?: string;
  cases: TestCaseResult[];
}

export interface QuestionExecutionMeta {
  entryPoint?: string;
  entryPointType?: 'class_method' | 'function' | 'stdin_stdout';
  className?: string;
  methodName?: string;
  parameterNames?: string[];
  parameterTypes?: string[];
  returnType?: string;
  executionMode?: 'function_call' | 'stdin_stdout';
}

export class CodeExecutionService {
  private readonly TIMEOUT_MS = 5000;
  private readonly MAX_CODE_SIZE = 64 * 1024; // 64 KB limit

  /**
   * Parses test case input into an array of function arguments.
   * Handles formats:
   * - Assignment syntax: `s = "abcabcbb"` or `nums = [2, 7, 11, 15], target = 9`
   * - JSON array / primitives: `["abcabcbb"]`, `[[2, 7, 11, 15], 9]`, `"abcabcbb"`
   * - Plain strings or numbers
   */
  public parseInputToArgs(inputStr: string, paramNames?: string[]): any[] {
    const s = (inputStr || '').trim();
    if (!s) return [''];

    // Check if input has variable assignments like `key = value, key2 = value2`
    if (s.includes('=')) {
      const regex = /(?:^|,\s*)([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*/g;
      const matches: { name: string; index: number; keyIndex: number }[] = [];
      let match: RegExpExecArray | null;
      while ((match = regex.exec(s)) !== null) {
        matches.push({ name: match[1], index: match.index + match[0].length, keyIndex: match.index });
      }

      if (matches.length > 0) {
        const parsedMap: Record<string, any> = {};
        for (let i = 0; i < matches.length; i++) {
          const name = matches[i].name;
          const start = matches[i].index;
          const end = i + 1 < matches.length ? matches[i + 1].keyIndex : s.length;
          let rawVal = s.slice(start, end).trim();
          if (rawVal.endsWith(',')) rawVal = rawVal.slice(0, -1).trim();

          try {
            parsedMap[name] = JSON.parse(rawVal);
          } catch {
            if ((rawVal.startsWith('"') && rawVal.endsWith('"')) || (rawVal.startsWith("'") && rawVal.endsWith("'"))) {
              parsedMap[name] = rawVal.slice(1, -1);
            } else {
              parsedMap[name] = rawVal;
            }
          }
        }

        if (paramNames && paramNames.length > 0) {
          const matched = paramNames.filter((p) => parsedMap[p] !== undefined);
          if (matched.length > 0) {
            return paramNames.map((p) => (parsedMap[p] !== undefined ? parsedMap[p] : ''));
          }
        }
        return Object.values(parsedMap);
      }
    }

    // Try parsing as JSON
    try {
      const val = JSON.parse(s);
      if (Array.isArray(val)) {
        if (paramNames && paramNames.length > 1 && val.length === paramNames.length) {
          return val;
        }
        if (!paramNames && val.length > 1 && (Array.isArray(val[0]) || typeof val[0] === 'object')) {
          return val;
        }
      }
      return [val];
    } catch {
      // Unquoted string or comma-separated
      if (paramNames && paramNames.length > 1 && s.includes(',')) {
        const parts = s.split(',').map((p) => p.trim());
        if (parts.length === paramNames.length) {
          return parts.map((p) => {
            try {
              return JSON.parse(p);
            } catch {
              return p;
            }
          });
        }
      }
      return [s];
    }
  }

  /**
   * Validates language and code payload.
   */
  public validateCode(code: string, language: string): SupportedLanguage {
    if (typeof code !== 'string' || code.trim().length === 0) {
      throw new BadRequestError('Code submission cannot be empty');
    }
    if (Buffer.byteLength(code, 'utf-8') > this.MAX_CODE_SIZE) {
      throw new BadRequestError(`Code exceeds maximum allowed size of ${this.MAX_CODE_SIZE / 1024} KB`);
    }

    const normLang = language.toLowerCase() as SupportedLanguage;
    const supported: SupportedLanguage[] = ['python', 'javascript', 'typescript', 'cpp', 'java'];
    if (!supported.includes(normLang)) {
      throw new BadRequestError(`Unsupported language: '${language}'. Supported: ${supported.join(', ')}`);
    }

    return normLang;
  }

  /**
   * Executes candidate code against a list of test cases in an isolated directory.
   */
  public async executeTestCases(
    code: string,
    language: SupportedLanguage,
    testCases: TestCaseInput[],
    questionMeta?: QuestionExecutionMeta
  ): Promise<ExecutionResult> {
    const runId = `run_${crypto.randomBytes(8).toString('hex')}`;
    if (!testCases || testCases.length === 0) {
      return {
        runId,
        passedCount: 0,
        totalCount: 0,
        allPassed: true,
        totalExecutionTimeMs: 0,
        cases: []
      };
    }

    // Attach parsed arguments to each test case
    const testCasesWithArgs: TestCaseInput[] = testCases.map((tc, idx) => ({
      ...tc,
      id: tc.id || idx + 1,
      name: tc.name || `Test ${tc.id || idx + 1}`,
      args: tc.args || this.parseInputToArgs(tc.input, questionMeta?.parameterNames)
    }));

    const runDir = path.join(os.tmpdir(), `interviewx_${runId}`);
    await fs.mkdir(runDir, { recursive: true });

    try {
      switch (language) {
        case 'python':
          return await this.runPython(runId, runDir, code, testCasesWithArgs, questionMeta);
        case 'javascript':
          return await this.runJavaScript(runId, runDir, code, testCasesWithArgs, questionMeta);
        case 'typescript':
          return await this.runTypeScript(runId, runDir, code, testCasesWithArgs, questionMeta);
        case 'cpp':
          return await this.runCpp(runId, runDir, code, testCasesWithArgs, questionMeta);
        case 'java':
          return await this.runJava(runId, runDir, code, testCasesWithArgs, questionMeta);
        default:
          throw new BadRequestError(`Execution for ${language} is not supported`);
      }
    } finally {
      // Clean up ephemeral workspace safely
      try {
        await fs.rm(runDir, { recursive: true, force: true });
      } catch (err) {
        console.warn(`Failed to clean up sandbox dir ${runDir}:`, err);
      }
    }
  }

  /**
   * Python test runner harness.
   * Instantiates Solution() class if defined, or invokes standalone function.
   */
  private async runPython(
    runId: string,
    runDir: string,
    code: string,
    testCases: TestCaseInput[],
    meta?: QuestionExecutionMeta
  ): Promise<ExecutionResult> {
    const className = meta?.className || 'Solution';
    const methodName = meta?.methodName || meta?.entryPoint || 'lengthOfLongestSubstring';

    const harnessScript = `
import sys
import json
import time
import inspect

${code}

test_cases = ${JSON.stringify(testCases)}
results = []

def normalize_compare(val_str, exp_str):
    v = (val_str or '').strip()
    e = (exp_str or '').strip()
    if v == e:
        return True
    try:
        pv = json.loads(v)
        pe = json.loads(e)
        return pv == pe
    except Exception:
        pass
    return v.replace(" ", "") == e.replace(" ", "")

# Locate Solution class or target function
target_class = None
target_fn = None
class_name = "${className}"
method_name = "${methodName}"

if class_name in globals() and inspect.isclass(globals()[class_name]):
    target_class = globals()[class_name]
else:
    for name, obj in list(globals().items()):
        if inspect.isclass(obj) and not name.startswith('_') and obj.__module__ == '__main__':
            target_class = obj
            break

if not target_class:
    if method_name and method_name in globals() and callable(globals()[method_name]):
        target_fn = globals()[method_name]
    else:
        funcs = [obj for name, obj in list(globals().items()) if callable(obj) and not inspect.isclass(obj) and not name.startswith('_') and name not in ['json', 'sys', 'time', 'inspect', 'normalize_compare']]
        if funcs:
            target_fn = funcs[-1]

for idx, tc in enumerate(test_cases):
    case_id = tc.get('id', idx + 1)
    case_name = tc.get('name', f"Test {case_id}")
    input_val = tc.get('input', '')
    expected = tc.get('expectedOutput', '').strip()
    args = tc.get('args', [])
    
    t_start = time.perf_counter()
    err_msg = ""
    actual_str = ""
    passed = False
    
    try:
        if target_class:
            inst = target_class()
            m_name = method_name
            if not m_name or not hasattr(inst, m_name):
                methods = [m for m in dir(inst) if not m.startswith('_') and callable(getattr(inst, m))]
                if not methods:
                    raise Exception(f"No callable methods found on {target_class.__name__}")
                m_name = methods[0]
            sig_fn = getattr(inst, m_name)
            param_count = len(inspect.signature(sig_fn).parameters)
            if len(args) == 1 and isinstance(args[0], (list, tuple)) and len(args[0]) == param_count:
                args = list(args[0])
            ret = sig_fn(*args)
        elif target_fn:
            param_count = len(inspect.signature(target_fn).parameters)
            if len(args) == 1 and isinstance(args[0], (list, tuple)) and len(args[0]) == param_count:
                args = list(args[0])
            ret = target_fn(*args)
        else:
            raise Exception("No Solution class or candidate function found in submission.")
            
        actual_str = json.dumps(ret) if ret is not None and not isinstance(ret, str) else str(ret if ret is not None else "")
        passed = normalize_compare(actual_str, expected) or (expected == "" and actual_str != "Runtime Error")
    except Exception as e:
        err_msg = str(e)
        actual_str = "Runtime Error"
        passed = False
    
    t_end = time.perf_counter()
    duration_ms = int((t_end - t_start) * 1000)
    
    results.append({
        "id": case_id,
        "name": case_name,
        "passed": passed,
        "input": input_val,
        "expected": expected,
        "actual": actual_str,
        "error": err_msg,
        "executionTimeMs": duration_ms
    })

print("__INTERVIEWX_RESULTS_DELIMITER__")
print(json.dumps(results))
`;

    const harnessFile = path.join(runDir, 'solution.py');
    await fs.writeFile(harnessFile, harnessScript, 'utf-8');

    const execResult = await this.executeSubprocess('python3', [harnessFile], runDir);

    if (execResult.exitCode !== 0 && !execResult.stdout.includes('__INTERVIEWX_RESULTS_DELIMITER__')) {
      return {
        runId,
        passedCount: 0,
        totalCount: testCases.length,
        allPassed: false,
        totalExecutionTimeMs: execResult.executionTimeMs,
        compileError: execResult.error || execResult.stderr || execResult.stdout || 'Python execution error',
        cases: testCases.map((tc, idx) => ({
          id: tc.id || idx + 1,
          name: tc.name || `Test ${tc.id || idx + 1}`,
          passed: false,
          input: tc.input,
          expected: tc.expectedOutput,
          actual: 'Execution Error',
          error: execResult.error || execResult.stderr || execResult.stdout,
          executionTimeMs: 0
        }))
      };
    }

    return this.parseDelimitedResults(runId, execResult.stdout, testCases, execResult.executionTimeMs);
  }

  /**
   * JavaScript / Node.js test runner harness.
   */
  private async runJavaScript(
    runId: string,
    runDir: string,
    code: string,
    testCases: TestCaseInput[],
    meta?: QuestionExecutionMeta
  ): Promise<ExecutionResult> {
    const className = meta?.className || 'Solution';
    const methodName = meta?.methodName || meta?.entryPoint || 'lengthOfLongestSubstring';

    const harnessScript = `
${code}

const testCases = ${JSON.stringify(testCases)};
const results = [];

let targetFn = null;
const className = "${className}";
const methodName = "${methodName}";

try {
  if (typeof Solution === 'function') {
    try {
      const inst = new Solution();
      if (typeof inst[methodName] === 'function') {
        targetFn = inst[methodName].bind(inst);
      }
    } catch (e) {}
  }
} catch (e) {}

if (!targetFn) {
  try {
    if (typeof eval(methodName) === 'function') {
      targetFn = eval(methodName);
    }
  } catch (e) {}
}

if (!targetFn && typeof twoSum === 'function') targetFn = twoSum;
if (!targetFn && typeof lengthOfLongestSubstring === 'function') targetFn = lengthOfLongestSubstring;
if (!targetFn && typeof solution === 'function') targetFn = solution;

testCases.forEach((tc, idx) => {
  const caseId = tc.id || idx + 1;
  const caseName = tc.name || ('Test ' + caseId);
  const inputStr = tc.input || '';
  const expected = (tc.expectedOutput || '').trim();
  const args = tc.args || [];

  const tStart = Date.now();
  let err = '';
  let actualStr = '';
  let passed = false;

  try {
    if (!targetFn) {
      throw new Error("No callable method '" + methodName + "' or candidate function found.");
    }

    let finalArgs = args;
    if (args.length === 1 && Array.isArray(args[0]) && targetFn.length === args[0].length) {
      finalArgs = args[0];
    }

    const ret = targetFn(...finalArgs);
    actualStr = typeof ret === 'object' && ret !== null ? JSON.stringify(ret) : String(ret !== undefined ? ret : '');
    
    const norm = (s) => (s || '').replace(/\\s+/g, '');
    passed = actualStr.trim() === expected || norm(actualStr) === norm(expected) || (expected === '' && actualStr !== 'Runtime Error');
  } catch (e) {
    err = e.message || String(e);
    actualStr = 'Runtime Error';
    passed = false;
  }

  const durationMs = Date.now() - tStart;
  results.push({
    id: caseId,
    name: caseName,
    passed,
    input: inputStr,
    expected,
    actual: actualStr,
    error: err,
    executionTimeMs: durationMs
  });
});

console.log("__INTERVIEWX_RESULTS_DELIMITER__");
console.log(JSON.stringify(results));
`;

    const harnessFile = path.join(runDir, 'solution.js');
    await fs.writeFile(harnessFile, harnessScript, 'utf-8');

    const execResult = await this.executeSubprocess('node', [harnessFile], runDir);

    if (execResult.exitCode !== 0 && !execResult.stdout.includes('__INTERVIEWX_RESULTS_DELIMITER__')) {
      return {
        runId,
        passedCount: 0,
        totalCount: testCases.length,
        allPassed: false,
        totalExecutionTimeMs: execResult.executionTimeMs,
        compileError: execResult.error || execResult.stderr || execResult.stdout || 'JavaScript execution error',
        cases: testCases.map((tc, idx) => ({
          id: tc.id || idx + 1,
          name: tc.name || `Test ${tc.id || idx + 1}`,
          passed: false,
          input: tc.input,
          expected: tc.expectedOutput,
          actual: 'Execution Error',
          error: execResult.error || execResult.stderr || execResult.stdout,
          executionTimeMs: 0
        }))
      };
    }

    return this.parseDelimitedResults(runId, execResult.stdout, testCases, execResult.executionTimeMs);
  }

  /**
   * TypeScript test runner harness (compiles with tsc and executes via Node).
   */
  private async runTypeScript(
    runId: string,
    runDir: string,
    code: string,
    testCases: TestCaseInput[],
    meta?: QuestionExecutionMeta
  ): Promise<ExecutionResult> {
    const className = meta?.className || 'Solution';
    const methodName = meta?.methodName || meta?.entryPoint || 'lengthOfLongestSubstring';

    const harnessScript = `
${code}

const testCases: any[] = ${JSON.stringify(testCases)};
const results: any[] = [];

let targetFn: any = null;
const className = "${className}";
const methodName = "${methodName}";

try {
  if (typeof (globalThis as any).Solution === 'function') {
    try {
      const inst = new (globalThis as any).Solution();
      if (typeof inst[methodName] === 'function') {
        targetFn = inst[methodName].bind(inst);
      }
    } catch (e) {}
  }
} catch (e) {}

if (!targetFn) {
  try {
    if (typeof (eval as any)(methodName) === 'function') {
      targetFn = (eval as any)(methodName);
    }
  } catch (e) {}
}

testCases.forEach((tc: any, idx: number) => {
  const caseId = tc.id || idx + 1;
  const caseName = tc.name || ('Test ' + caseId);
  const inputStr = tc.input || '';
  const expected = (tc.expectedOutput || '').trim();
  const args = tc.args || [];

  const tStart = Date.now();
  let err = '';
  let actualStr = '';
  let passed = false;

  try {
    if (!targetFn) {
      throw new Error("No callable method '" + methodName + "' or candidate function found.");
    }

    let finalArgs = args;
    if (args.length === 1 && Array.isArray(args[0]) && targetFn.length === args[0].length) {
      finalArgs = args[0];
    }

    const ret = targetFn(...finalArgs);
    actualStr = typeof ret === 'object' && ret !== null ? JSON.stringify(ret) : String(ret !== undefined ? ret : '');
    
    const norm = (s: string) => (s || '').replace(/\\s+/g, '');
    passed = actualStr.trim() === expected || norm(actualStr) === norm(expected) || (expected === '' && actualStr !== 'Runtime Error');
  } catch (e: any) {
    err = e.message || String(e);
    actualStr = 'Runtime Error';
    passed = false;
  }

  const durationMs = Date.now() - tStart;
  results.push({
    id: caseId,
    name: caseName,
    passed,
    input: inputStr,
    expected,
    actual: actualStr,
    error: err,
    executionTimeMs: durationMs
  });
});

console.log("__INTERVIEWX_RESULTS_DELIMITER__");
console.log(JSON.stringify(results));
`;

    const tsFile = path.join(runDir, 'solution.ts');
    const jsFile = path.join(runDir, 'solution.js');
    await fs.writeFile(tsFile, harnessScript, 'utf-8');

    // Compile TypeScript with tsc
    const compileResult = await this.executeSubprocess(
      'tsc',
      [tsFile, '--target', 'es2020', '--module', 'commonjs', '--skipLibCheck'],
      runDir
    );

    if (compileResult.exitCode !== 0) {
      return {
        runId,
        passedCount: 0,
        totalCount: testCases.length,
        allPassed: false,
        totalExecutionTimeMs: compileResult.executionTimeMs,
        compileError: compileResult.stderr || compileResult.stdout || 'TypeScript compilation failed',
        cases: testCases.map((tc, idx) => ({
          id: tc.id || idx + 1,
          name: tc.name || `Test ${tc.id || idx + 1}`,
          passed: false,
          input: tc.input,
          expected: tc.expectedOutput,
          actual: 'Compilation Error',
          error: compileResult.stderr || compileResult.stdout,
          executionTimeMs: 0
        }))
      };
    }

    // Run compiled JS with node
    const execResult = await this.executeSubprocess('node', [jsFile], runDir);

    if (execResult.exitCode !== 0 && !execResult.stdout.includes('__INTERVIEWX_RESULTS_DELIMITER__')) {
      return {
        runId,
        passedCount: 0,
        totalCount: testCases.length,
        allPassed: false,
        totalExecutionTimeMs: execResult.executionTimeMs,
        compileError: execResult.error || execResult.stderr || execResult.stdout || 'TypeScript runtime execution error',
        cases: testCases.map((tc, idx) => ({
          id: tc.id || idx + 1,
          name: tc.name || `Test ${tc.id || idx + 1}`,
          passed: false,
          input: tc.input,
          expected: tc.expectedOutput,
          actual: 'Execution Error',
          error: execResult.error || execResult.stderr || execResult.stdout,
          executionTimeMs: 0
        }))
      };
    }

    return this.parseDelimitedResults(runId, execResult.stdout, testCases, execResult.executionTimeMs);
  }

  /**
   * C++ test runner harness (compiles with g++ and executes).
   * Pre-includes standard libraries and namespace std ahead of candidate code.
   */
  private async runCpp(
    runId: string,
    runDir: string,
    code: string,
    testCases: TestCaseInput[],
    meta?: QuestionExecutionMeta
  ): Promise<ExecutionResult> {
    const srcFile = path.join(runDir, 'solution.cpp');
    const binFile = path.join(runDir, 'solution');

    const methodName = meta?.methodName || meta?.entryPoint || 'lengthOfLongestSubstring';

    // Build C++ test runner that calls Solution method for each test case
    let testRunnerBody = '';
    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const caseId = tc.id || i + 1;
      const expected = JSON.stringify(tc.expectedOutput);
      const args = tc.args || [];

      // Generate C++ argument declarations
      const argDecls: string[] = [];
      const callArgs: string[] = [];

      args.forEach((arg, argIdx) => {
        const varName = `arg_${i}_${argIdx}`;
        callArgs.push(varName);

        if (typeof arg === 'string') {
          argDecls.push(`string ${varName} = ${JSON.stringify(arg)};`);
        } else if (typeof arg === 'number') {
          argDecls.push(`int ${varName} = ${arg};`);
        } else if (typeof arg === 'boolean') {
          argDecls.push(`bool ${varName} = ${arg ? 'true' : 'false'};`);
        } else if (Array.isArray(arg)) {
          if (arg.length > 0 && typeof arg[0] === 'string') {
            argDecls.push(`vector<string> ${varName} = {${arg.map((s) => JSON.stringify(s)).join(', ')}};`);
          } else {
            argDecls.push(`vector<int> ${varName} = {${arg.join(', ')}};`);
          }
        } else {
          argDecls.push(`string ${varName} = ${JSON.stringify(String(arg))};`);
        }
      });

      testRunnerBody += `
    {
        ${argDecls.join('\n        ')}
        auto t0 = chrono::high_resolution_clock::now();
        string actualStr = "";
        string errMsg = "";
        bool passed = false;
        try {
            auto ret = solver.${methodName}(${callArgs.join(', ')});
            actualStr = serializeRet(ret);
            string exp = ${expected};
            passed = normalizeCompare(actualStr, exp);
        } catch (const exception& e) {
            errMsg = e.what();
            actualStr = "Runtime Error";
            passed = false;
        } catch (...) {
            errMsg = "Unknown native exception";
            actualStr = "Runtime Error";
            passed = false;
        }
        auto t1 = chrono::high_resolution_clock::now();
        int ms = chrono::duration_cast<chrono::milliseconds>(t1 - t0).count();
        if (i_case > 0) cout << ",\\n";
        cout << "{\\"id\\": " << ${caseId}
             << ", \\"name\\": " << escapeJson(${JSON.stringify(tc.name || `Test ${caseId}`)})
             << ", \\"passed\\": " << (passed ? "true" : "false")
             << ", \\"input\\": " << escapeJson(${JSON.stringify(tc.input)})
             << ", \\"expected\\": " << escapeJson(${JSON.stringify(tc.expectedOutput)})
             << ", \\"actual\\": " << escapeJson(actualStr)
             << ", \\"error\\": " << escapeJson(errMsg)
             << ", \\"executionTimeMs\\": " << ms << "}";
        i_case++;
    }
`;
    }

    const fullCppCode = `
#include <iostream>
#include <vector>
#include <string>
#include <algorithm>
#include <unordered_map>
#include <unordered_set>
#include <map>
#include <set>
#include <queue>
#include <stack>
#include <cmath>
#include <chrono>
#include <sstream>
#include <type_traits>

using namespace std;

// Candidate's Solution
${code}

template <typename T>
string serializeRet(const T& val) {
    stringstream ss;
    if constexpr (is_same_v<decay_t<T>, string>) {
        ss << val;
    } else if constexpr (is_same_v<decay_t<T>, bool>) {
        ss << (val ? "true" : "false");
    } else if constexpr (is_same_v<decay_t<T>, vector<int>>) {
        ss << "[";
        for (size_t i = 0; i < val.size(); ++i) {
            if (i > 0) ss << ", ";
            ss << val[i];
        }
        ss << "]";
    } else if constexpr (is_same_v<decay_t<T>, vector<string>>) {
        ss << "[";
        for (size_t i = 0; i < val.size(); ++i) {
            if (i > 0) ss << ", ";
            ss << "\\"" << val[i] << "\\"";
        }
        ss << "]";
    } else {
        ss << val;
    }
    return ss.str();
}

string escapeJson(const string& s) {
    stringstream ss;
    ss << "\\"";
    for (char c : s) {
        if (c == '\\\\') ss << "\\\\\\\\";
        else if (c == '\\"') ss << "\\\\\\\"";
        else if (c == '\\n') ss << "\\\\n";
        else if (c == '\\r') {}
        else ss << c;
    }
    ss << "\\"";
    return ss.str();
}

bool normalizeCompare(const string& actual, const string& expected) {
    if (actual == expected) return true;
    string a_clean = actual, e_clean = expected;
    a_clean.erase(remove_if(a_clean.begin(), a_clean.end(), ::isspace), a_clean.end());
    e_clean.erase(remove_if(e_clean.begin(), e_clean.end(), ::isspace), e_clean.end());
    return a_clean == e_clean;
}

int main() {
    Solution solver;
    cout << "__INTERVIEWX_RESULTS_DELIMITER__\\n[\\n";
    int i_case = 0;
    ${testRunnerBody}
    cout << "\\n]\\n";
    return 0;
}
`;

    await fs.writeFile(srcFile, fullCppCode, 'utf-8');

    // Compile step with g++
    const compileResult = await this.executeSubprocess('g++', ['-O2', '-std=c++17', srcFile, '-o', binFile], runDir);
    if (compileResult.exitCode !== 0) {
      return {
        runId,
        passedCount: 0,
        totalCount: testCases.length,
        allPassed: false,
        totalExecutionTimeMs: compileResult.executionTimeMs,
        compileError: compileResult.stderr || compileResult.stdout || 'C++ compilation failed',
        cases: testCases.map((tc, idx) => ({
          id: tc.id || idx + 1,
          name: tc.name || `Test ${tc.id || idx + 1}`,
          passed: false,
          input: tc.input,
          expected: tc.expectedOutput,
          actual: 'Compilation Error',
          error: compileResult.stderr || compileResult.stdout,
          executionTimeMs: 0
        }))
      };
    }

    // Execute compiled binary
    const execResult = await this.executeSubprocess(binFile, [], runDir);

    if (execResult.exitCode !== 0 && !execResult.stdout.includes('__INTERVIEWX_RESULTS_DELIMITER__')) {
      return {
        runId,
        passedCount: 0,
        totalCount: testCases.length,
        allPassed: false,
        totalExecutionTimeMs: execResult.executionTimeMs,
        compileError: execResult.error || execResult.stderr || execResult.stdout || 'C++ runtime execution error',
        cases: testCases.map((tc, idx) => ({
          id: tc.id || idx + 1,
          name: tc.name || `Test ${tc.id || idx + 1}`,
          passed: false,
          input: tc.input,
          expected: tc.expectedOutput,
          actual: 'Execution Error',
          error: execResult.error || execResult.stderr || execResult.stdout,
          executionTimeMs: 0
        }))
      };
    }

    return this.parseDelimitedResults(runId, execResult.stdout, testCases, execResult.executionTimeMs);
  }

  /**
   * Java test runner harness (compiles with javac and executes via java).
   */
  private async runJava(
    runId: string,
    runDir: string,
    code: string,
    testCases: TestCaseInput[],
    meta?: QuestionExecutionMeta
  ): Promise<ExecutionResult> {
    const srcFile = path.join(runDir, 'Main.java');
    const methodName = meta?.methodName || meta?.entryPoint || 'lengthOfLongestSubstring';

    // Generate Java test calls
    let testRunnerBody = '';
    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const caseId = tc.id || i + 1;
      const expected = JSON.stringify(tc.expectedOutput);
      const args = tc.args || [];

      const argDecls: string[] = [];
      const callArgs: string[] = [];

      args.forEach((arg, argIdx) => {
        const varName = `arg_${i}_${argIdx}`;
        callArgs.push(varName);

        if (typeof arg === 'string') {
          argDecls.push(`String ${varName} = ${JSON.stringify(arg)};`);
        } else if (typeof arg === 'number') {
          argDecls.push(`int ${varName} = ${arg};`);
        } else if (typeof arg === 'boolean') {
          argDecls.push(`boolean ${varName} = ${arg ? 'true' : 'false'};`);
        } else if (Array.isArray(arg)) {
          if (arg.length > 0 && typeof arg[0] === 'string') {
            argDecls.push(`String[] ${varName} = new String[]{${arg.map((s) => JSON.stringify(s)).join(', ')}};`);
          } else {
            argDecls.push(`int[] ${varName} = new int[]{${arg.join(', ')}};`);
          }
        } else {
          argDecls.push(`String ${varName} = ${JSON.stringify(String(arg))};`);
        }
      });

      testRunnerBody += `
        {
            ${argDecls.join('\n            ')}
            long t0 = System.currentTimeMillis();
            String actualStr = "";
            String errMsg = "";
            boolean passed = false;
            try {
                Object ret = solver.${methodName}(${callArgs.join(', ')});
                actualStr = serialize(ret);
                String exp = ${expected};
                passed = normalizeCompare(actualStr, exp);
            } catch (Throwable e) {
                errMsg = e.getMessage() != null ? e.getMessage() : e.toString();
                actualStr = "Runtime Error";
                passed = false;
            }
            long t1 = System.currentTimeMillis();
            if (i_case > 0) sb.append(",\\n");
            sb.append("{\\"id\\": " + ${caseId} + ", \\"name\\": " + escapeJson(${JSON.stringify(tc.name || `Test ${caseId}`)})
                + ", \\"passed\\": " + passed
                + ", \\"input\\": " + escapeJson(${JSON.stringify(tc.input)})
                + ", \\"expected\\": " + escapeJson(${JSON.stringify(tc.expectedOutput)})
                + ", \\"actual\\": " + escapeJson(actualStr)
                + ", \\"error\\": " + escapeJson(errMsg)
                + ", \\"executionTimeMs\\": " + (t1 - t0) + "}");
            i_case++;
        }
`;
    }

    const fullJavaCode = `
import java.util.*;
import java.io.*;

// Candidate's Solution
${code}

public class Main {
    private static String serialize(Object obj) {
        if (obj == null) return "null";
        if (obj instanceof int[]) {
            return Arrays.toString((int[]) obj);
        }
        if (obj instanceof boolean[]) {
            return Arrays.toString((boolean[]) obj);
        }
        if (obj instanceof Object[]) {
            return Arrays.deepToString((Object[]) obj);
        }
        if (obj instanceof List) {
            return obj.toString();
        }
        return String.valueOf(obj);
    }

    private static String escapeJson(String s) {
        if (s == null) return String.valueOf((char) 34) + (char) 34;
        StringBuilder sb = new StringBuilder();
        sb.append((char) 34);
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == 92) { sb.append((char) 92); sb.append((char) 92); }
            else if (c == 34) { sb.append((char) 92); sb.append((char) 34); }
            else if (c == 10) { sb.append((char) 92); sb.append('n'); }
            else if (c == 13) {}
            else sb.append(c);
        }
        sb.append((char) 34);
        return sb.toString();
    }

    private static boolean normalizeCompare(String actual, String expected) {
        if (actual.equals(expected)) return true;
        return actual.replaceAll("\\\\s+", "").equals(expected.replaceAll("\\\\s+", ""));
    }

    public static void main(String[] args) {
        Solution solver = new Solution();
        StringBuilder sb = new StringBuilder();
        sb.append("__INTERVIEWX_RESULTS_DELIMITER__\\n[\\n");
        int i_case = 0;
        ${testRunnerBody}
        sb.append("\\n]\\n");
        System.out.println(sb.toString());
    }
}
`;

    await fs.writeFile(srcFile, fullJavaCode, 'utf-8');

    // Compile step with javac
    const compileResult = await this.executeSubprocess('javac', [srcFile], runDir);
    if (compileResult.exitCode !== 0) {
      return {
        runId,
        passedCount: 0,
        totalCount: testCases.length,
        allPassed: false,
        totalExecutionTimeMs: compileResult.executionTimeMs,
        compileError: compileResult.stderr || compileResult.stdout || 'Java compilation failed',
        cases: testCases.map((tc, idx) => ({
          id: tc.id || idx + 1,
          name: tc.name || `Test ${tc.id || idx + 1}`,
          passed: false,
          input: tc.input,
          expected: tc.expectedOutput,
          actual: 'Compilation Error',
          error: compileResult.stderr || compileResult.stdout,
          executionTimeMs: 0
        }))
      };
    }

    // Execute compiled Java bytecode
    const execResult = await this.executeSubprocess('java', ['-cp', runDir, 'Main'], runDir);

    if (execResult.exitCode !== 0 && !execResult.stdout.includes('__INTERVIEWX_RESULTS_DELIMITER__')) {
      return {
        runId,
        passedCount: 0,
        totalCount: testCases.length,
        allPassed: false,
        totalExecutionTimeMs: execResult.executionTimeMs,
        compileError: execResult.error || execResult.stderr || execResult.stdout || 'Java runtime execution error',
        cases: testCases.map((tc, idx) => ({
          id: tc.id || idx + 1,
          name: tc.name || `Test ${tc.id || idx + 1}`,
          passed: false,
          input: tc.input,
          expected: tc.expectedOutput,
          actual: 'Execution Error',
          error: execResult.error || execResult.stderr || execResult.stdout,
          executionTimeMs: 0
        }))
      };
    }

    return this.parseDelimitedResults(runId, execResult.stdout, testCases, execResult.executionTimeMs);
  }

  /**
   * Parses JSON output emitted after __INTERVIEWX_RESULTS_DELIMITER__.
   */
  private parseDelimitedResults(
    runId: string,
    rawStdout: string,
    testCases: TestCaseInput[],
    wallClockTimeMs: number
  ): ExecutionResult {
    const parts = rawStdout.split('__INTERVIEWX_RESULTS_DELIMITER__');
    if (parts.length < 2) {
      return {
        runId,
        passedCount: 0,
        totalCount: testCases.length,
        allPassed: false,
        totalExecutionTimeMs: wallClockTimeMs,
        compileError: rawStdout || 'Runner produced unparseable output',
        cases: testCases.map((tc, idx) => ({
          id: tc.id || idx + 1,
          name: tc.name || `Test ${tc.id || idx + 1}`,
          passed: false,
          input: tc.input,
          expected: tc.expectedOutput,
          actual: 'Parse Error',
          executionTimeMs: 0
        }))
      };
    }

    try {
      const parsedCases: TestCaseResult[] = JSON.parse(parts[1].trim());
      const passedCount = parsedCases.filter((c) => c.passed).length;

      return {
        runId,
        passedCount,
        totalCount: parsedCases.length,
        allPassed: passedCount === parsedCases.length,
        totalExecutionTimeMs: wallClockTimeMs,
        cases: parsedCases
      };
    } catch (err: any) {
      return {
        runId,
        passedCount: 0,
        totalCount: testCases.length,
        allPassed: false,
        totalExecutionTimeMs: wallClockTimeMs,
        compileError: `Failed to parse execution results: ${err.message}`,
        cases: []
      };
    }
  }

  /**
   * Spawns an isolated subprocess with timeout and memory guards.
   */
  private executeSubprocess(
    cmd: string,
    args: string[],
    cwd: string
  ): Promise<{ stdout: string; stderr: string; exitCode: number | null; executionTimeMs: number; error?: string }> {
    return new Promise((resolve) => {
      const startTime = Date.now();
      let stdout = '';
      let stderr = '';
      let timedOut = false;

      const javaHome = process.env.JAVA_HOME || '/Library/Java/JavaVirtualMachines/jdk-25.jdk/Contents/Home';
      const customPath = `${javaHome}/bin:/opt/homebrew/bin:${process.env.PATH || '/usr/local/bin:/usr/bin:/bin'}`;

      const child = spawn(cmd, args, {
        cwd,
        env: {
          PATH: customPath,
          HOME: os.tmpdir(),
          NODE_ENV: 'test',
          JAVA_HOME: javaHome
        },
        timeout: this.TIMEOUT_MS
      });

      const timer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill('SIGKILL');
        } catch {}
      }, this.TIMEOUT_MS);

      child.stdout.on('data', (data) => {
        if (stdout.length < 50000) {
          stdout += data.toString();
        }
      });

      child.stderr.on('data', (data) => {
        if (stderr.length < 50000) {
          stderr += data.toString();
        }
      });

      child.on('error', (err) => {
        clearTimeout(timer);
        resolve({
          stdout,
          stderr: stderr + `\n${err.message}`,
          exitCode: 1,
          executionTimeMs: Date.now() - startTime,
          error: timedOut ? 'Execution timed out (5s limit exceeded)' : err.message
        });
      });

      child.on('close', (code) => {
        clearTimeout(timer);
        const duration = Date.now() - startTime;
        resolve({
          stdout,
          stderr,
          exitCode: timedOut ? 124 : code,
          executionTimeMs: duration,
          error: timedOut ? 'Execution timed out (5s limit exceeded)' : undefined
        });
      });
    });
  }
}

export const codeExecutionService = new CodeExecutionService();
