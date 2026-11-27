import { Question } from '../models/Question.js';

export const INITIAL_QUESTIONS = [
  // 1. DSA - Two Sum Equivalent (Target Pair Search)
  {
    title: 'Two Sum - Target Index Search',
    slug: 'two-sum-target-index-search',
    description: `Given an array of integers \`nums\` and an integer \`target\`, return indices of the two numbers such that they add up to \`target\`.

### Constraints:
- \`2 <= nums.length <= 10^4\`
- \`-10^9 <= nums[i] <= 10^9\`
- \`-10^9 <= target <= 10^9\`
- Exactly one valid answer exists.
- You may not use the same element twice.`,
    roundType: 'dsa',
    difficulty: 'easy',
    category: 'algorithms',
    topics: ['arrays', 'hash-table', 'two-pointers'],
    companies: ['google', 'meta', 'amazon', 'general'],
    roles: ['backend', 'frontend', 'fullstack', 'general'],
    experienceLevels: ['entry', 'mid', 'senior', 'staff'],
    supportedLanguages: ['python', 'javascript', 'typescript', 'cpp', 'java'],
    entryPoint: 'twoSum',
    entryPointType: 'class_method',
    className: 'Solution',
    methodName: 'twoSum',
    parameterNames: ['nums', 'target'],
    parameterTypes: ['vector<int>', 'int'],
    returnType: 'vector<int>',
    executionMode: 'function_call',
    starterCode: {
      python: `class Solution:\n    def twoSum(self, nums: list[int], target: int) -> list[int]:\n        pass\n`,
      javascript: `/**\n * @param {number[]} nums\n * @param {number} target\n * @return {number[]}\n */\nvar twoSum = function(nums, target) {\n    \n};\n`,
      typescript: `function twoSum(nums: number[], target: number): number[] {\n    \n};\n`,
      cpp: `class Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) {\n        \n    }\n};\n`,
      java: `class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        \n    }\n}\n`
    },
    starterCodeByLanguage: {
      python: `class Solution:\n    def twoSum(self, nums: list[int], target: int) -> list[int]:\n        pass\n`,
      javascript: `/**\n * @param {number[]} nums\n * @param {number} target\n * @return {number[]}\n */\nvar twoSum = function(nums, target) {\n    \n};\n`,
      typescript: `function twoSum(nums: number[], target: number): number[] {\n    \n};\n`,
      cpp: `class Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) {\n        \n    }\n};\n`,
      java: `class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        \n    }\n}\n`
    },
    publicExamples: [
      {
        input: 'nums = [2, 7, 11, 15], target = 9',
        output: '[0, 1]',
        explanation: 'Because nums[0] + nums[1] == 9, we return [0, 1].'
      },
      {
        input: 'nums = [3, 2, 4], target = 6',
        output: '[1, 2]',
        explanation: 'nums[1] + nums[2] == 6, so indices 1 and 2 are returned.'
      }
    ],
    hiddenTestCases: [
      { input: 'nums = [3, 3], target = 6', expectedOutput: '[0, 1]', isSecret: true },
      { input: 'nums = [-1, -2, -3, -4, -5], target = -8', expectedOutput: '[2, 4]', isSecret: true },
      { input: 'nums = [1000000000, 5, 1000000000], target = 2000000000', expectedOutput: '[0, 2]', isSecret: true }
    ],
    adaptiveFollowUps: [
      { prompt: 'What is the space-time trade-off if the input array is already sorted?', category: 'algorithmic-tradeoffs', expectedKeywords: ['two pointers', 'O(1) space'] }
    ],
    source: 'InterviewX Curated',
    license: 'proprietary',
    status: 'published',
    timeLimitMinutes: 20
  },

  // 2. DSA - Longest Substring Without Repeating Characters
  {
    title: 'Longest Substring Without Repeating Characters',
    slug: 'longest-substring-without-repeating-characters',
    description: `Given a string \`s\`, find the length of the longest substring without repeating characters.

### Constraints:
- \`0 <= s.length <= 5 * 10^4\`
- \`s\` consists of English letters, digits, symbols and spaces.`,
    roundType: 'dsa',
    difficulty: 'medium',
    category: 'algorithms',
    topics: ['strings', 'sliding-window', 'hash-map'],
    companies: ['amazon', 'google', 'microsoft', 'general'],
    roles: ['backend', 'frontend', 'fullstack', 'general'],
    experienceLevels: ['entry', 'mid', 'senior', 'staff'],
    supportedLanguages: ['python', 'javascript', 'typescript', 'cpp', 'java'],
    entryPoint: 'lengthOfLongestSubstring',
    entryPointType: 'class_method',
    className: 'Solution',
    methodName: 'lengthOfLongestSubstring',
    parameterNames: ['s'],
    parameterTypes: ['string'],
    returnType: 'int',
    executionMode: 'function_call',
    starterCode: {
      python: `class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        pass\n`,
      javascript: `/**\n * @param {string} s\n * @return {number}\n */\nvar lengthOfLongestSubstring = function(s) {\n    \n};\n`,
      typescript: `function lengthOfLongestSubstring(s: string): number {\n    \n};\n`,
      cpp: `class Solution {\npublic:\n    int lengthOfLongestSubstring(string s) {\n        \n    }\n};\n`,
      java: `class Solution {\n    public int lengthOfLongestSubstring(String s) {\n        \n    }\n}\n`
    },
    starterCodeByLanguage: {
      python: `class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        pass\n`,
      javascript: `/**\n * @param {string} s\n * @return {number}\n */\nvar lengthOfLongestSubstring = function(s) {\n    \n};\n`,
      typescript: `function lengthOfLongestSubstring(s: string): number {\n    \n};\n`,
      cpp: `class Solution {\npublic:\n    int lengthOfLongestSubstring(string s) {\n        \n    }\n};\n`,
      java: `class Solution {\n    public int lengthOfLongestSubstring(String s) {\n        \n    }\n}\n`
    },
    publicExamples: [
      {
        input: 's = "abcabcbb"',
        output: '3',
        explanation: 'The answer is "abc", with the length of 3.'
      },
      {
        input: 's = "bbbbb"',
        output: '1',
        explanation: 'The answer is "b", with the length of 1.'
      }
    ],
    hiddenTestCases: [
      { input: 's = "pwwkew"', expectedOutput: '3', isSecret: true },
      { input: 's = ""', expectedOutput: '0', isSecret: true },
      { input: 's = "abba"', expectedOutput: '2', isSecret: true },
      { input: 's = "dvdf"', expectedOutput: '3', isSecret: true },
      { input: 's = "tmmzuxt"', expectedOutput: '5', isSecret: true },
      { input: 's = "aab"', expectedOutput: '2', isSecret: true },
      { input: 's = "abccba"', expectedOutput: '3', isSecret: true },
      { input: 's = " "', expectedOutput: '1', isSecret: true }
    ],
    adaptiveFollowUps: [
      { prompt: 'How does your solution scale when processing Unicode characters or a streaming token pipeline?', category: 'scalability' }
    ],
    source: 'InterviewX Curated',
    license: 'proprietary',
    status: 'published',
    timeLimitMinutes: 25
  },

  // 3. DSA - LRU Cache Design
  {
    title: 'LRU Cache Design & Implementation',
    slug: 'lru-cache-design-implementation',
    description: `Design a data structure that follows the constraints of a **Least Recently Used (LRU) cache**.

Implement the \`LRUCache\` class:
- \`LRUCache(int capacity)\`: Initialize the LRU cache with positive size \`capacity\`.
- \`int get(int key)\`: Return the value of the \`key\` if the key exists, otherwise return \`-1\`.
- \`void put(int key, int value)\`: Update the value of the \`key\` if the \`key\` exists. Otherwise, add the key-value pair to the cache. If the number of keys exceeds the \`capacity\` from this operation, evict the least recently used key.

The functions \`get\` and \`put\` must each run in \`O(1)\` average time complexity.`,
    roundType: 'dsa',
    difficulty: 'medium',
    category: 'data-structures',
    topics: ['hash-map', 'doubly-linked-list', 'design'],
    companies: ['google', 'meta', 'amazon', 'uber', 'general'],
    roles: ['backend', 'fullstack', 'sre', 'general'],
    experienceLevels: ['mid', 'senior', 'staff'],
    supportedLanguages: ['python', 'javascript', 'typescript', 'cpp', 'java'],
    starterCode: {
      python: `class LRUCache:\n    def __init__(self, capacity: int):\n        pass\n\n    def get(self, key: int) -> int:\n        return -1\n\n    def put(self, key: int, value: int) -> None:\n        pass\n`,
      javascript: `class LRUCache {\n  constructor(capacity) {\n  }\n  get(key) {\n    return -1;\n  }\n  put(key, value) {\n  }\n}\n`,
      typescript: `class LRUCache {\n  constructor(capacity: number) {}\n  get(key: number): number {\n    return -1;\n  }\n  put(key: number, value: number): void {}\n}\n`,
      cpp: `class LRUCache {\npublic:\n    LRUCache(int capacity) {}\n    int get(int key) { return -1; }\n    void put(int key, int value) {}\n};\n`,
      java: `class LRUCache {\n    public LRUCache(int capacity) {}\n    public int get(int key) { return -1; }\n    public void put(int key, int value) {}\n}\n`
    },
    publicExamples: [
      {
        input: '["LRUCache", "put", "put", "get", "put", "get", "put", "get", "get", "get"]\n[[2], [1, 1], [2, 2], [1], [3, 3], [2], [4, 4], [1], [3], [4]]',
        output: '[null, null, null, 1, null, -1, null, -1, 3, 4]',
        explanation: 'Cache evicts key 2 when key 3 is added, and evicts key 1 when key 4 is added.'
      }
    ],
    hiddenTestCases: [
      { input: 'capacity = 1, put(2,1), get(2), put(3,2), get(2), get(3)', expectedOutput: '[1, -1, 2]', isSecret: true }
    ],
    adaptiveFollowUps: [
      { prompt: 'How would you make this LRU cache thread-safe in a multi-threaded high concurrency environment?', category: 'concurrency', expectedKeywords: ['mutex', 'read write lock', 'sharding'] }
    ],
    source: 'InterviewX Curated',
    license: 'proprietary',
    status: 'published',
    timeLimitMinutes: 30
  },

  // 4. DSA - Course Schedule / Topological Sort
  {
    title: 'Course Schedule - Dependency Graph Resolution',
    slug: 'course-schedule-dependency-resolution',
    description: `There are a total of \`numCourses\` courses you have to take, labeled from \`0\` to \`numCourses - 1\`. You are given an array \`prerequisites\` where \`prerequisites[i] = [ai, bi]\` indicates that you must take course \`bi\` first if you want to take course \`ai\`.

Return \`true\` if you can finish all courses. Otherwise, return \`false\`.

### Constraints:
- \`1 <= numCourses <= 2000\`
- \`0 <= prerequisites.length <= 5000\`
- All the pairs \`prerequisites[i]\` are unique.`,
    roundType: 'dsa',
    difficulty: 'medium',
    category: 'algorithms',
    topics: ['graphs', 'topological-sort', 'bfs', 'dfs'],
    companies: ['google', 'microsoft', 'uber', 'general'],
    roles: ['backend', 'fullstack', 'general'],
    experienceLevels: ['mid', 'senior', 'staff'],
    supportedLanguages: ['python', 'javascript', 'typescript', 'cpp', 'java'],
    starterCode: {
      python: `def canFinish(numCourses: int, prerequisites: list[list[int]]) -> bool:\n    # Implement cycle detection / topological sort\n    pass\n`,
      javascript: `function canFinish(numCourses, prerequisites) {\n  // Implement cycle detection / topological sort\n}\n`,
      typescript: `function canFinish(numCourses: number, prerequisites: number[][]): boolean {\n  return false;\n}\n`,
      cpp: `#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    bool canFinish(int numCourses, vector<vector<int>>& prerequisites) {\n        return false;\n    }\n};\n`,
      java: `class Solution {\n    public boolean canFinish(int numCourses, int[][] prerequisites) {\n        return false;\n    }\n}\n`
    },
    publicExamples: [
      {
        input: 'numCourses = 2, prerequisites = [[1,0]]',
        output: 'true',
        explanation: 'There are 2 courses to take. To take course 1 you should have finished course 0. So it is possible.'
      },
      {
        input: 'numCourses = 2, prerequisites = [[1,0],[0,1]]',
        output: 'false',
        explanation: 'To take course 1 you should have finished course 0, and to take course 0 you should also have finished course 1. Circular dependency makes it impossible.'
      }
    ],
    hiddenTestCases: [
      { input: 'numCourses = 3, prerequisites = [[0,1],[1,2],[2,0]]', expectedOutput: 'false', isSecret: true },
      { input: 'numCourses = 4, prerequisites = [[1,0],[2,0],[3,1],[3,2]]', expectedOutput: 'true', isSecret: true }
    ],
    adaptiveFollowUps: [
      { prompt: 'What if we also need to output the valid compilation order of courses (Kahn algorithm)?', category: 'algorithms' }
    ],
    source: 'InterviewX Curated',
    license: 'proprietary',
    status: 'published',
    timeLimitMinutes: 25
  },

  // 5. DSA - Trapping Rain Water
  {
    title: 'Trapping Rain Water',
    slug: 'trapping-rain-water',
    description: `Given \`n\` non-negative integers representing an elevation map where the width of each bar is \`1\`, compute how much water it can trap after raining.

### Constraints:
- \`n == height.length\`
- \`1 <= n <= 2 * 10^4\`
- \`0 <= height[i] <= 10^5\``,
    roundType: 'dsa',
    difficulty: 'hard',
    category: 'algorithms',
    topics: ['two-pointers', 'dynamic-programming', 'stack'],
    companies: ['google', 'amazon', 'meta', 'general'],
    roles: ['backend', 'fullstack', 'general'],
    experienceLevels: ['mid', 'senior', 'staff'],
    supportedLanguages: ['python', 'javascript', 'typescript', 'cpp', 'java'],
    starterCode: {
      python: `def trap(height: list[int]) -> int:\n    # Implement optimal two-pointer water trapping\n    pass\n`,
      javascript: `function trap(height) {\n  // Implement optimal two-pointer water trapping\n}\n`,
      typescript: `function trap(height: number[]): number {\n  return 0;\n}\n`,
      cpp: `#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    int trap(vector<int>& height) {\n        return 0;\n    }\n};\n`,
      java: `class Solution {\n    public int trap(int[] height) {\n        return 0;\n    }\n}\n`
    },
    publicExamples: [
      {
        input: 'height = [0,1,0,2,1,0,1,3,2,1,2,1]',
        output: '6',
        explanation: 'The above elevation map is represented by array [0,1,0,2,1,0,1,3,2,1,2,1]. In this case, 6 units of rain water are being trapped.'
      },
      {
        input: 'height = [4,2,0,3,2,5]',
        output: '9',
        explanation: '9 units of rain water are trapped between peaks 4 and 5.'
      }
    ],
    hiddenTestCases: [
      { input: 'height = [3]', expectedOutput: '0', isSecret: true },
      { input: 'height = [5,4,1,2]', expectedOutput: '1', isSecret: true },
      { input: 'height = [0,0,0,0]', expectedOutput: '0', isSecret: true }
    ],
    adaptiveFollowUps: [
      { prompt: 'Can you achieve O(1) auxiliary space and explain how the two pointers maintain invariant peak bounds?', category: 'algorithmic-tradeoffs' }
    ],
    source: 'InterviewX Curated',
    license: 'proprietary',
    status: 'published',
    timeLimitMinutes: 30
  },

  // 6. DSA - Binary Tree Maximum Path Sum
  {
    title: 'Binary Tree Maximum Path Sum',
    slug: 'binary-tree-maximum-path-sum',
    description: `A **path** in a binary tree is a sequence of nodes where each pair of adjacent nodes in the sequence has an edge connecting them. A node can only appear in the sequence at most once. Note that the path does not need to pass through the root.

The **path sum** of a path is the sum of the node's values in the path.

Given the \`root\` of a binary tree, return the maximum **path sum** of any non-empty path.`,
    roundType: 'dsa',
    difficulty: 'hard',
    category: 'data-structures',
    topics: ['trees', 'depth-first-search', 'recursion'],
    companies: ['meta', 'google', 'uber', 'general'],
    roles: ['backend', 'fullstack', 'general'],
    experienceLevels: ['senior', 'staff'],
    supportedLanguages: ['python', 'javascript', 'typescript', 'cpp', 'java'],
    starterCode: {
      python: `# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\n\ndef maxPathSum(root) -> int:\n    pass\n`,
      javascript: `function maxPathSum(root) {\n  // Implement DFS path recursion\n}\n`,
      typescript: `function maxPathSum(root: any): number {\n  return 0;\n}\n`,
      cpp: `struct TreeNode { int val; TreeNode *left; TreeNode *right; };\nclass Solution {\npublic:\n    int maxPathSum(TreeNode* root) {\n        return 0;\n    }\n};\n`,
      java: `class Solution {\n    public int maxPathSum(TreeNode root) {\n        return 0;\n    }\n}\n`
    },
    publicExamples: [
      {
        input: 'root = [1,2,3]',
        output: '6',
        explanation: 'The optimal path is 2 -> 1 -> 3 with a path sum of 2 + 1 + 3 = 6.'
      },
      {
        input: 'root = [-10,9,20,null,null,15,7]',
        output: '42',
        explanation: 'The optimal path is 15 -> 20 -> 7 with a path sum of 15 + 20 + 7 = 42.'
      }
    ],
    hiddenTestCases: [
      { input: 'root = [-3]', expectedOutput: '-3', isSecret: true },
      { input: 'root = [2,-1]', expectedOutput: '2', isSecret: true }
    ],
    adaptiveFollowUps: [
      { prompt: 'What happens when all node values in the tree are negative?', category: 'edge-cases' }
    ],
    source: 'InterviewX Curated',
    license: 'proprietary',
    status: 'published',
    timeLimitMinutes: 30
  },

  // 7. System Design - Distributed Rate Limiter
  {
    title: 'Design a High-Throughput Distributed Rate Limiter',
    slug: 'design-distributed-rate-limiter',
    description: `Design a distributed rate-limiting tier for a multi-tenant API gateway serving **1,000,000 requests per second**.

### Requirements:
1. **Functional**:
   - Support tier-based limits (e.g. Free: 60 req/min, Enterprise: 10,000 req/sec).
   - Accurately return \`429 Too Many Requests\` with \`Retry-After\` and \`X-RateLimit-*\` headers when quotas are exceeded.
   - Support IP, API key, and User ID rate keys.

2. **Non-Functional**:
   - Ultra-low latency: rate evaluation overhead must be **< 2ms** at p99.
   - High availability & fault tolerance: local fallback when central cache clusters experience partition.
   - Concurrency & race condition safety across distributed worker nodes.`,
    roundType: 'system_design',
    difficulty: 'medium',
    category: 'system-architecture',
    topics: ['rate-limiting', 'redis', 'sliding-window-counter', 'distributed-systems'],
    companies: ['uber', 'google', 'meta', 'general'],
    roles: ['backend', 'sre', 'fullstack', 'general'],
    experienceLevels: ['mid', 'senior', 'staff'],
    supportedLanguages: ['python', 'javascript', 'typescript', 'cpp', 'java'],
    starterCode: {
      python: `# System Design Architecture Blueprint\n# Define your data model, caching strategy, and Lua script/sliding-window algorithm\n`,
      javascript: `// System Design Architecture Blueprint\n`,
      typescript: `// System Design Architecture Blueprint\n`,
      cpp: `// System Design Architecture Blueprint\n`,
      java: `// System Design Architecture Blueprint\n`
    },
    publicExamples: [
      {
        input: 'Client sends 65 requests within a 60-second window on a 60 req/min rule.',
        output: 'Requests 1-60 return 200 OK. Requests 61-65 return 429 Too Many Requests with Retry-After header.'
      }
    ],
    hiddenTestCases: [],
    adaptiveFollowUps: [
      { prompt: 'Compare the Token Bucket algorithm with Sliding Window Counter in Redis under hot-key write amplification.', category: 'trade-offs' },
      { prompt: 'How do you prevent cache stampedes if your primary Redis sentinel cluster fails?', category: 'resilience' }
    ],
    source: 'InterviewX Curated',
    license: 'proprietary',
    status: 'published',
    timeLimitMinutes: 45
  },

  // 8. System Design - Global Notification & Event Fanout Service
  {
    title: 'Design a Global Real-Time Notification & Fanout Service',
    slug: 'design-global-notification-fanout-service',
    description: `Design an event-driven notification platform capable of fanning out notifications across Push (APNs, FCM), SMS, Email, and in-app WebSockets to **50 million active users**.

### Requirements:
1. **Functional**:
   - High priority transactional alerts (< 3 sec delivery SLA).
   - Marketing campaigns with fanout to 10M+ users simultaneously.
   - User preference center (channel opt-ins, quiet hours, rate throttling).
   - Deduplication and idempotency to guarantee no candidate receives duplicate payment alerts.

2. **Non-Functional**:
   - Exactly-once / At-least-once messaging semantics with dead-letter queue (DLQ) recovery.
   - Horizontal elasticity during breaking-news spike loads.`,
    roundType: 'system_design',
    difficulty: 'hard',
    category: 'distributed-systems',
    topics: ['message-queues', 'kafka', 'websockets', 'event-driven-architecture'],
    companies: ['meta', 'uber', 'amazon', 'general'],
    roles: ['backend', 'sre', 'general'],
    experienceLevels: ['senior', 'staff'],
    supportedLanguages: ['python', 'javascript', 'typescript', 'cpp', 'java'],
    starterCode: {
      python: `# Architecture Notes and Pipeline Layout\n`,
      javascript: `// Architecture Notes and Pipeline Layout\n`,
      typescript: `// Architecture Notes and Pipeline Layout\n`,
      cpp: `// Architecture Notes and Pipeline Layout\n`,
      java: `// Architecture Notes and Pipeline Layout\n`
    },
    publicExamples: [
      {
        input: 'Breaking news published to 10,000,000 subscribed subscribers.',
        output: 'Fanout message queues partition workers by subscriber region, processing 100k events/sec per worker group.'
      }
    ],
    hiddenTestCases: [],
    adaptiveFollowUps: [
      { prompt: 'How do you handle backpressure when downstream mobile push providers (APNs/FCM) apply strict rate limits?', category: 'backpressure' }
    ],
    source: 'InterviewX Curated',
    license: 'proprietary',
    status: 'published',
    timeLimitMinutes: 45
  },

  // 9. Behavioral - Handling High-Stakes Technical Disagreement
  {
    title: 'Architectural Disagreement with Senior Stakeholders',
    slug: 'behavioral-architectural-disagreement',
    description: `Describe a specific situation where you strongly disagreed with a senior tech lead or product stakeholder regarding a critical architecture or technical roadmap decision.

### Structure your response using the STAR methodology:
- **Situation**: Context, technical stakes, and parties involved.
- **Task**: The decision to be made and your specific role.
- **Action**: How you articulated data-driven trade-offs, benchmarks, or prototypes without creating friction.
- **Result**: Final outcome, team alignment, long-term impact, and what you learned.`,
    roundType: 'behavioral',
    difficulty: 'medium',
    category: 'leadership',
    topics: ['conflict-resolution', 'communication', 'star-methodology', 'technical-leadership'],
    companies: ['amazon', 'google', 'meta', 'microsoft', 'general'],
    roles: ['backend', 'frontend', 'fullstack', 'sre', 'general'],
    experienceLevels: ['entry', 'mid', 'senior', 'staff'],
    supportedLanguages: ['python', 'javascript', 'typescript', 'cpp', 'java'],
    starterCode: {
      python: `# Candidate verbal response evaluated via real-time speech and sentiment\n`,
      javascript: `// Candidate verbal response evaluated via real-time speech and sentiment\n`,
      typescript: `// Candidate verbal response evaluated via real-time speech and sentiment\n`,
      cpp: `// Candidate verbal response evaluated via real-time speech and sentiment\n`,
      java: `// Candidate verbal response evaluated via real-time speech and sentiment\n`
    },
    publicExamples: [
      {
        input: 'Example topic: Proposing an asynchronous event bus versus synchronous REST microservice chaining.',
        output: 'Interviewer evaluates STAR delivery, emotional intelligence, and business-focused compromise.'
      }
    ],
    hiddenTestCases: [],
    adaptiveFollowUps: [
      { prompt: 'If the team ultimately decided to go against your proposal, how did you commit to the project and support the team?', category: 'disagree-and-commit', expectedKeywords: ['disagree and commit', 'ownership', 'collaboration'] }
    ],
    source: 'InterviewX Curated',
    license: 'proprietary',
    status: 'published',
    timeLimitMinutes: 15
  },

  // 10. Behavioral - High-Severity Production Incident & Blameless Post-Mortem
  {
    title: 'Managing a Critical Production Outage & Blameless Post-Mortem',
    slug: 'behavioral-production-outage-post-mortem',
    description: `Walk through the most severe production incident or system failure you encountered in your career.

### Structure your response using the STAR methodology:
- **Situation**: Nature of the outage, user blast radius, and business impact.
- **Task**: Your responsibilities during the live incident mitigation.
- **Action**: Diagnostic steps, triage, rollout of mitigation/rollback, communication with stakeholders.
- **Result**: Time to recovery (MTTR), preventative root cause fixes implemented, and blameless post-mortem findings.`,
    roundType: 'behavioral',
    difficulty: 'hard',
    category: 'leadership',
    topics: ['incident-management', 'blameless-postmortem', 'resilience', 'ownership'],
    companies: ['google', 'uber', 'amazon', 'general'],
    roles: ['backend', 'sre', 'fullstack', 'general'],
    experienceLevels: ['mid', 'senior', 'staff'],
    supportedLanguages: ['python', 'javascript', 'typescript', 'cpp', 'java'],
    starterCode: {
      python: `# Candidate verbal response evaluated via real-time speech and incident triage depth\n`,
      javascript: `// Candidate verbal response evaluated via real-time speech and incident triage depth\n`,
      typescript: `// Candidate verbal response evaluated via real-time speech and incident triage depth\n`,
      cpp: `// Candidate verbal response evaluated via real-time speech and incident triage depth\n`,
      java: `// Candidate verbal response evaluated via real-time speech and incident triage depth\n`
    },
    publicExamples: [
      {
        input: 'Example scenario: Database connection pool exhaustion under sudden traffic spike causing 504 gateway timeouts.',
        output: 'Interviewer assesses calm composure, diagnostic methodology, circuit breakers, and long-term mitigation.'
      }
    ],
    hiddenTestCases: [],
    adaptiveFollowUps: [
      { prompt: 'What concrete telemetry or automated circuit breaking did you introduce to prevent this exact failure class in the future?', category: 'observability' }
    ],
    source: 'InterviewX Curated',
    license: 'proprietary',
    status: 'published',
    timeLimitMinutes: 15
  },

  // 11. Resume Deep-Dive - Distributed Microservices Architecture Drill-Down
  {
    title: 'Deep-Dive: Production Systems Architecture & Scalability Bottlenecks',
    slug: 'resume-distributed-architecture-drilldown',
    description: `The interviewer will drill down into the most complex project or service featured on your verified resume.

### Discussion Focus:
1. End-to-end data flow: client request through load balancers, caching tiers, services, and persistence layers.
2. The single greatest scalability bottleneck or single point of failure (SPOF) you encountered.
3. Quantifiable performance metrics: latency improvements, cost reduction, or throughput achievements.`,
    roundType: 'resume',
    difficulty: 'medium',
    category: 'experience-drilldown',
    topics: ['architecture', 'scalability', 'data-modeling', 'tradeoffs'],
    companies: ['google', 'meta', 'microsoft', 'amazon', 'uber', 'general'],
    roles: ['backend', 'fullstack', 'sre', 'general'],
    experienceLevels: ['entry', 'mid', 'senior', 'staff'],
    supportedLanguages: ['python', 'javascript', 'typescript', 'cpp', 'java'],
    starterCode: {
      python: `# Interactive technical discussion based on candidate's parsed resume\n`,
      javascript: `// Interactive technical discussion based on candidate's parsed resume\n`,
      typescript: `// Interactive technical discussion based on candidate's parsed resume\n`,
      cpp: `// Interactive technical discussion based on candidate's parsed resume\n`,
      java: `// Interactive technical discussion based on candidate's parsed resume\n`
    },
    publicExamples: [
      {
        input: 'Parsed resume lists: "Designed low-latency checkout pipeline handling 50k RPS using Kafka and Redis"',
        output: 'Interviewer conducts technical inquiry into partition keys, consumer group rebalancing, and database transaction consistency.'
      }
    ],
    hiddenTestCases: [],
    adaptiveFollowUps: [
      { prompt: 'If you were rebuilding this system from scratch today with 10x the traffic, what design decisions would you reverse?', category: 'reflection' }
    ],
    source: 'InterviewX Curated',
    license: 'proprietary',
    status: 'published',
    timeLimitMinutes: 30
  }
];

/**
 * Idempotently seeds the initial question bank.
 * Updates existing records or inserts new ones based on unique slug.
 */
export async function seedQuestionBank(): Promise<{ inserted: number; updated: number }> {
  let inserted = 0;
  let updated = 0;

  for (const qData of INITIAL_QUESTIONS) {
    const existing = await Question.findOne({ slug: qData.slug });
    if (existing) {
      await Question.updateOne({ slug: qData.slug }, { $set: qData });
      updated++;
    } else {
      await Question.create(qData);
      inserted++;
    }
  }

  return { inserted, updated };
}

