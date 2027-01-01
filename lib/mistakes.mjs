/**
 * The fixed list of mistake types. Because every problem uses the same list,
 * mistakes can be counted across problems. Never rename an ID: users' saved
 * history refers to them.
 *
 * Each entry is [label, what it means (for the AI), habit to try (for the user)].
 */
export const MISTAKE_TYPES = {
  empty_input: ["Empty or tiny input", "Fails when the input is empty, has one element, or is null", "Before you submit, run the smallest input the problem allows."],
  off_by_one: ["Off-by-one", "Loop bound, index or slice is one too far or one too short, or an inner loop starts at the wrong index, so an item is paired with itself", "Trace the first and last pass of each loop by hand."],
  duplicates: ["Repeated values", "Breaks only when the input contains equal values, such as returning the same result twice", "Add a test where every value is the same."],
  number_range: ["Negatives and overflow", "Breaks on negative numbers, zero, very large values or integer overflow", "Try zero, a negative number and the largest value allowed."],
  base_case: ["Base case", "Missing or wrong base case in recursion or dynamic programming", "Write the smallest case first and check it returns the right answer alone."],
  initial_value: ["Starting value", "A variable, table or best-so-far value is set to the wrong value before the work starts", "Ask what each variable should hold before anything has been read."],
  update_order: ["Update order", "State is read or written in the wrong order, such as storing before checking", "For each line in the loop, ask whether it needs the old value or the new one."],
  pointer_move: ["Pointer or window movement", "A pointer or window edge moves at the wrong time or not at all", "Say out loud why each pointer moves, and check it can never move backwards."],
  not_tracked: ["Forgetting what was visited", "Does not track visited or used items, so work repeats or loops forever", "Decide where an item gets marked as used, and mark it before moving on."],
  shared_state: ["Changing shared data", "Mutates or stores a reference to data that is still in use, such as an uncopied path", "When you save a list, ask whether something will change it later."],
  wrong_structure: ["Data structure choice", "The data structure does not support what the algorithm needs", "List the operations you need most, then pick the structure that makes them fast."],
  wrong_approach: ["Approach cannot work", "The idea itself gives wrong answers, such as greedy where it is not valid", "Look for a small input that breaks your idea before you write code."],
  too_slow: ["Too slow", "Correct idea but too slow or too much memory for the constraints", "Read the input limits first and work out how many steps you can afford."],
  return_value: ["Return value", "Returns the wrong thing, in the wrong format, or misses a return", "Re-read what to return, including when there is no answer."],
  misread: ["Misread the problem", "Solves a different problem or ignores a stated rule", "Explain one example in your own words before you start."],
  language_slip: ["Language slip", "Syntax, typo or language behaviour, such as integer division or reference equality", "Check how your language treats division, equality and empty values."],
};

export const MISTAKE_IDS = Object.keys(MISTAKE_TYPES);

export function describeMistakes() {
  return MISTAKE_IDS.map((id) => `- ${id}: ${MISTAKE_TYPES[id][1]}`).join("\n");
}
