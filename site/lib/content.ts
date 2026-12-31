/** The examples on the page. Every piece of code here really fails on the input its nudge names. */

export type Stage = "Nudge" | "Approach" | "Strategy" | "Detail";
export type Hint = { stage: Stage; text: string; deeper: string };

export type Lesson = {
  title: string;
  difficulty: "Easy" | "Medium";
  statement: string;
  code: string[];
  /** The line with the mistake, counted from 1 as in an editor. */
  line: number;
  mistake: string;
  nudge: string;
  tip: string;
  warning: { count: number; of: number };
  hints: Hint[];
};

export const TWO_SUM: Lesson = {
  title: "Two Sum",
  difficulty: "Easy",
  statement: "Given a list of numbers and a target, return the positions of the two numbers that add up to it.",
  code: [
    "class Solution:",
    "    def twoSum(self, nums, target):",
    "        seen = {}",
    "        for i, n in enumerate(nums):",
    "            seen[n] = i",
    "            if target - n in seen:",
    "                return [seen[target - n], i]",
  ],
  line: 5,
  mistake: "Update order",
  nudge: "Trace target 6 with [3, 2, 4]. Which position does the first 3 pair with?",
  tip: "For each line in the loop, ask whether it needs the old value or the new one.",
  warning: { count: 3, of: 8 },
  hints: [
    { stage: "Nudge", text: "For each number, what exact partner would complete the target?", deeper: "With target 9, the number 2 is waiting for one specific value." },
    { stage: "Nudge", text: "A slow version searches the rest of the list every time. What could you remember to avoid that?", deeper: "Picture walking through the list once with a notebook." },
    { stage: "Approach", text: "Use a hash map from value to position, so finding a partner takes constant time.", deeper: "Each lookup costs the same however long the list is." },
    { stage: "Strategy", text: "Walk left to right. For each number, look for its partner among the numbers already passed.", deeper: "Only store numbers you have finished with." },
    { stage: "Detail", text: "Checking and storing in the right order matters when a number is exactly half the target.", deeper: "Try target 6 with a single 3 and trace each line." },
  ],
};

export const SUBARRAY_SUM: Lesson = {
  title: "Subarray Sum Equals K",
  difficulty: "Medium",
  statement: "Given a list of numbers and a value k, count the unbroken runs of numbers that add up to k.",
  code: [
    "class Solution:",
    "    def subarraySum(self, nums, k):",
    "        seen, total, count = {0: 1}, 0, 0",
    "        for n in nums:",
    "            total += n",
    "            seen[total] = seen.get(total, 0) + 1",
    "            count += seen.get(total - k, 0)",
    "        return count",
  ],
  line: 6,
  mistake: "Update order",
  nudge: "Run nums = [1] with k = 0 by hand. Which run gets counted on the first pass?",
  tip: "For each line in the loop, ask whether it needs the old value or the new one.",
  warning: { count: 3, of: 8 },
  hints: [
    { stage: "Nudge", text: "You know the sum up to here, and the sum up to an earlier point. What does that tell you about the part between?", deeper: "Subtract one from the other and see what is left." },
    { stage: "Nudge", text: "Trying every start and end repeats the same additions. What running value could you keep instead?", deeper: "One pass is enough if you carry the right number with you." },
    { stage: "Approach", text: "Keep a running total, and a map of how often each earlier total has appeared.", deeper: "The map answers how many starting points work for the current end." },
    { stage: "Strategy", text: "At each number, look up how many earlier totals equal the current total minus k.", deeper: "Every match is one run that ends here." },
    { stage: "Detail", text: "Decide whether the current total goes into the map before or after the lookup.", deeper: "Think about what happens when k is 0." },
  ],
};

export type Repeat = { title: string; code: string[]; line: number; nudge: string };

export const REPEATED = {
  mistake: "Empty or tiny input",
  tip: "Before you submit, run the smallest input the problem allows.",
  next: "Binary Tree Level Order Traversal",
  problems: [
    {
      title: "Longest Consecutive Sequence",
      code: ["seen = set(nums)", "best = 1", "for n in seen:", "    if n - 1 not in seen:", "        end = n", "        while end in seen:", "            end += 1", "        best = max(best, end - n)", "return best"],
      line: 2,
      nudge: "Run it on an empty list. What comes back, and what should?",
    },
    {
      title: "Merge Two Sorted Lists",
      code: ["head = a if a.val <= b.val else b", "other = b if head is a else a", "tail = head", "while tail.next and other:", "    if tail.next.val > other.val:", "        tail.next, other = other, tail.next", "    tail = tail.next", "tail.next = tail.next or other", "return head"],
      line: 1,
      nudge: "Trace the first line when list a has no nodes.",
    },
    {
      title: "Maximum Depth of Binary Tree",
      code: ["queue, depth = [root], 0", "while queue:", "    depth += 1", "    below = []", "    for node in queue:", "        below += [node.left, node.right]", "    queue = [n for n in below if n]", "return depth"],
      line: 1,
      nudge: "What is in the queue when the tree is empty?",
    },
  ] satisfies Repeat[],
};

/** The labels in lib/mistakes.mjs, in the same order. */
export const MISTAKE_TYPES = [
  "Empty or tiny input", "Off-by-one", "Repeated values", "Negatives and overflow",
  "Base case", "Starting value", "Update order", "Pointer or window movement",
  "Forgetting what was visited", "Changing shared data", "Data structure choice", "Approach cannot work",
  "Too slow", "Return value", "Misread the problem", "Language slip",
];

/** The last eight checked problems, newest first, and whether the same mistake was in each. */
export const HISTORY: [title: string, repeated: boolean][] = [
  ["Two Sum", true],
  ["Valid Parentheses", false],
  ["Merge Intervals", false],
  ["Contains Duplicate II", true],
  ["Climbing Stairs", false],
  ["Continuous Subarray Sum", true],
  ["Number of Islands", false],
  ["Group Anagrams", false],
];
