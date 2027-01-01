/**
 * Test material for the AI. Problem statements are written in our own words.
 *
 * Each sample says what is wrong before the AI sees it. `ok` lists every label
 * we accept, because some bugs fairly fit two types. "correct" samples check
 * that the AI does not invent mistakes. The last group is both slow and wrong,
 * and the wrong answer is what the user needs to hear about.
 */
export const PROBLEMS = {
  "two-sum": ["Two Sum", "Easy", "Given an array of integers nums and an integer target, return the positions of the two numbers that add up to target. Exactly one answer exists and you may not use the same element twice. 2 <= nums.length <= 10^4. Example: nums = [2,7,11,15], target = 9 gives [0,1]."],
  "valid-parentheses": ["Valid Parentheses", "Easy", "Given a string s made of the characters ()[]{}, decide whether every opening bracket is closed by the same type in the right order. 1 <= s.length <= 10^4. Example: \"([])\" is true, \"(]\" is false."],
  "best-time-to-buy-and-sell-stock": ["Best Time to Buy and Sell Stock", "Easy", "prices[i] is the price of a stock on day i. Pick one day to buy and a later day to sell. Return the largest profit, or 0 if no profit is possible. 1 <= prices.length <= 10^5. Example: [7,1,5,3,6,4] gives 5."],
  "longest-substring-without-repeating-characters": ["Longest Substring Without Repeating Characters", "Medium", "Given a string s, return the length of the longest contiguous part that has no repeated character. 0 <= s.length <= 5 * 10^4. Example: \"abcabcbb\" gives 3."],
  "3sum": ["3Sum", "Medium", "Given an integer array nums, return all unique triplets of values at three different positions that add up to 0. The result must not contain the same triplet twice. 3 <= nums.length <= 3000. Example: [-1,0,1,2,-1,-4] gives [[-1,-1,2],[-1,0,1]]."],
  "number-of-islands": ["Number of Islands", "Medium", "Given a grid of \"1\" (land) and \"0\" (water), count the islands. An island is land connected up, down, left or right. 1 <= rows, columns <= 300. The grid contains strings, not numbers."],
  "coin-change": ["Coin Change", "Medium", "Given coin values and an amount, return the fewest coins needed to make the amount, or -1 if it cannot be made. Each coin can be used any number of times. 1 <= coins.length <= 12, 0 <= amount <= 10^4. Example: [1,2,5], 11 gives 3."],
  "subsets": ["Subsets", "Medium", "Given an integer array nums of unique elements, return every possible subset, in any order and without duplicates. 1 <= nums.length <= 10. Example: [1,2] gives [[],[1],[2],[1,2]]."],
  "binary-search": ["Binary Search", "Easy", "Given an ascending array nums of distinct integers and a target, return the position of target, or -1 if it is missing. The solution must run in O(log n). 1 <= nums.length <= 10^4."],
  "trapping-rain-water": ["Trapping Rain Water", "Hard", "height[i] is the height of a bar of width 1. Work out how many units of rain water stay trapped between the bars. 1 <= height.length <= 2 * 10^4. Example: [0,1,0,2,1,0,1,3,2,1,2,1] gives 6."],
};

const s = (slug, ok, code, language = "python3") => ({ slug, ok: ok.split("|"), code: code.replace(/^\n/, ""), language });

export const SAMPLES = [
  s("two-sum", "update_order", `
def twoSum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        seen[n] = i
        if target - n in seen:
            return [seen[target - n], i]`),
  s("two-sum", "too_slow", `
def twoSum(nums, target):
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            for _ in range(len(nums)):
                pass
            if nums[i] + nums[j] == target:
                return [i, j]`),
  s("two-sum", "return_value", `
def twoSum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [target - n, n]
        seen[n] = i`),
  s("two-sum", "correct", `
def twoSum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i`),
  s("valid-parentheses", "empty_input", `
def isValid(s):
    pairs = {')': '(', ']': '[', '}': '{'}
    stack = []
    for c in s:
        if c in pairs:
            if stack.pop() != pairs[c]:
                return False
        else:
            stack.append(c)
    return not stack`),
  s("valid-parentheses", "return_value", `
def isValid(s):
    pairs = {')': '(', ']': '[', '}': '{'}
    stack = []
    for c in s:
        if c in pairs:
            if not stack or stack.pop() != pairs[c]:
                return False
        else:
            stack.append(c)
    return True`),
  s("valid-parentheses", "wrong_approach|wrong_structure", `
def isValid(s):
    return (s.count('(') == s.count(')') and
            s.count('[') == s.count(']') and
            s.count('{') == s.count('}'))`),
  s("valid-parentheses", "correct", `
def isValid(s):
    while '()' in s or '[]' in s or '{}' in s:
        s = s.replace('()', '').replace('[]', '').replace('{}', '')
    return s == ''`),
  s("best-time-to-buy-and-sell-stock", "wrong_approach|misread", `
def maxProfit(prices):
    return max(prices) - min(prices)`),
  s("best-time-to-buy-and-sell-stock", "initial_value", `
def maxProfit(prices):
    low = 0
    best = 0
    for p in prices:
        low = min(low, p)
        best = max(best, p - low)
    return best`),
  s("best-time-to-buy-and-sell-stock", "too_slow", `
def maxProfit(prices):
    best = 0
    for i in range(len(prices)):
        for j in range(i + 1, len(prices)):
            best = max(best, prices[j] - prices[i])
    return best`),
  s("best-time-to-buy-and-sell-stock", "misread", `
def maxProfit(prices):
    total = 0
    for i in range(1, len(prices)):
        if prices[i] > prices[i - 1]:
            total += prices[i] - prices[i - 1]
    return total`),
  s("best-time-to-buy-and-sell-stock", "correct", `
def maxProfit(prices):
    best = 0
    high = 0
    for p in reversed(prices):
        high = max(high, p)
        best = max(best, high - p)
    return best`),
  s("longest-substring-without-repeating-characters", "pointer_move", `
def lengthOfLongestSubstring(s):
    last = {}
    left = 0
    best = 0
    for right, c in enumerate(s):
        if c in last:
            left = last[c] + 1
        last[c] = right
        best = max(best, right - left + 1)
    return best`),
  s("longest-substring-without-repeating-characters", "off_by_one", `
def lengthOfLongestSubstring(s):
    seen = set()
    left = 0
    best = 0
    for right in range(len(s)):
        while s[right] in seen:
            seen.remove(s[left])
            left += 1
        seen.add(s[right])
        best = max(best, right - left)
    return best`),
  s("longest-substring-without-repeating-characters", "misread|wrong_approach", `
def lengthOfLongestSubstring(s):
    return len(set(s))`),
  s("longest-substring-without-repeating-characters", "correct", `
def lengthOfLongestSubstring(s):
    window = ''
    best = 0
    for c in s:
        if c in window:
            window = window[window.index(c) + 1:]
        window += c
        best = max(best, len(window))
    return best`),
  s("3sum", "duplicates", `
def threeSum(nums):
    nums.sort()
    out = []
    for i in range(len(nums) - 2):
        l, r = i + 1, len(nums) - 1
        while l < r:
            t = nums[i] + nums[l] + nums[r]
            if t < 0:
                l += 1
            elif t > 0:
                r -= 1
            else:
                out.append([nums[i], nums[l], nums[r]])
                l += 1
                r -= 1
    return out`),
  s("3sum", "pointer_move", `
def threeSum(nums):
    nums.sort()
    out = set()
    for i in range(len(nums) - 2):
        l, r = i + 1, len(nums) - 1
        while l < r:
            t = nums[i] + nums[l] + nums[r]
            if t < 0:
                r -= 1
            elif t > 0:
                l += 1
            else:
                out.add((nums[i], nums[l], nums[r]))
                l += 1
                r -= 1
    return [list(t) for t in out]`),
  s("3sum", "too_slow", `
def threeSum(nums):
    out = set()
    n = len(nums)
    for i in range(n):
        for j in range(i + 1, n):
            for k in range(j + 1, n):
                if nums[i] + nums[j] + nums[k] == 0:
                    out.add(tuple(sorted((nums[i], nums[j], nums[k]))))
    return [list(t) for t in out]`),
  s("number-of-islands", "not_tracked", `
def numIslands(grid):
    rows, cols = len(grid), len(grid[0])
    def visit(r, c):
        if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":
            return
        visit(r + 1, c)
        visit(r - 1, c)
        visit(r, c + 1)
        visit(r, c - 1)
    count = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "1":
                count += 1
                visit(r, c)
    return count`),
  s("number-of-islands", "language_slip|misread", `
def numIslands(grid):
    count = 0
    def sink(r, c):
        if 0 <= r < len(grid) and 0 <= c < len(grid[0]) and grid[r][c] == 1:
            grid[r][c] = 0
            sink(r + 1, c); sink(r - 1, c); sink(r, c + 1); sink(r, c - 1)
    for r in range(len(grid)):
        for c in range(len(grid[0])):
            if grid[r][c] == 1:
                count += 1
                sink(r, c)
    return count`),
  s("number-of-islands", "off_by_one", `
def numIslands(grid):
    count = 0
    def sink(r, c):
        if 0 <= r < len(grid) and 0 <= c < len(grid[0]) and grid[r][c] == "1":
            grid[r][c] = "0"
            sink(r + 1, c); sink(r - 1, c); sink(r, c + 1); sink(r, c - 1)
    for r in range(len(grid) - 1):
        for c in range(len(grid[0])):
            if grid[r][c] == "1":
                count += 1
                sink(r, c)
    return count`),
  s("number-of-islands", "correct", `
def numIslands(grid):
    from collections import deque
    seen = set()
    count = 0
    for r in range(len(grid)):
        for c in range(len(grid[0])):
            if grid[r][c] == "1" and (r, c) not in seen:
                count += 1
                q = deque([(r, c)])
                seen.add((r, c))
                while q:
                    a, b = q.popleft()
                    for x, y in ((a+1, b), (a-1, b), (a, b+1), (a, b-1)):
                        if 0 <= x < len(grid) and 0 <= y < len(grid[0]) and grid[x][y] == "1" and (x, y) not in seen:
                            seen.add((x, y))
                            q.append((x, y))
    return count`),
  s("coin-change", "wrong_approach", `
def coinChange(coins, amount):
    coins.sort(reverse=True)
    used = 0
    for c in coins:
        used += amount // c
        amount %= c
    return used if amount == 0 else -1`),
  s("coin-change", "initial_value", `
def coinChange(coins, amount):
    dp = [0] * (amount + 1)
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount]`),
  s("coin-change", "return_value", `
def coinChange(coins, amount):
    dp = [0] + [float('inf')] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount]`),
  s("coin-change", "too_slow|not_tracked", `
def coinChange(coins, amount):
    def go(left):
        if left == 0:
            return 0
        if left < 0:
            return float('inf')
        return 1 + min(go(left - c) for c in coins)
    best = go(amount)
    return best if best != float('inf') else -1`),
  s("coin-change", "base_case|initial_value", `
def coinChange(coins, amount):
    dp = [float('inf')] * (amount + 1)
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount] if dp[amount] != float('inf') else -1`),
  s("coin-change", "correct", `
def coinChange(coins, amount):
    level, seen, steps = {0}, {0}, 0
    while level:
        if amount in level:
            return steps
        level = {x + c for x in level for c in coins if x + c <= amount} - seen
        seen |= level
        steps += 1
    return -1`),
  s("subsets", "shared_state", `
def subsets(nums):
    out = []
    path = []
    def go(i):
        if i == len(nums):
            out.append(path)
            return
        path.append(nums[i])
        go(i + 1)
        path.pop()
        go(i + 1)
    go(0)
    return out`),
  s("subsets", "base_case|return_value|off_by_one", `
def subsets(nums):
    out = []
    def go(i, path):
        if i == len(nums) - 1:
            out.append(path)
            return
        go(i + 1, path + [nums[i]])
        go(i + 1, path)
    go(0, [])
    return out`),
  s("subsets", "correct", `
def subsets(nums):
    out = [[]]
    for n in nums:
        out += [x + [n] for x in out]
    return out`),
  s("binary-search", "off_by_one|pointer_move", `
def search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1`),
  s("binary-search", "language_slip", `
def search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) / 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1`),
  s("trapping-rain-water", "number_range|update_order", `
def trap(height):
    total = 0
    left_max = 0
    right_max = [0] * (len(height) + 1)
    for i in range(len(height) - 1, -1, -1):
        right_max[i] = max(right_max[i + 1], height[i])
    for i, h in enumerate(height):
        total += min(left_max, right_max[i + 1]) - h
        left_max = max(left_max, h)
    return total`),
  s("trapping-rain-water", "too_slow", `
def trap(height):
    total = 0
    for i in range(len(height)):
        total += min(max(height[:i + 1]), max(height[i:])) - height[i]
    return total`),
  s("trapping-rain-water", "correct", `
def trap(height):
    l, r = 0, len(height) - 1
    lm = rm = total = 0
    while l < r:
        if height[l] < height[r]:
            lm = max(lm, height[l])
            total += lm - height[l]
            l += 1
        else:
            rm = max(rm, height[r])
            total += rm - height[r]
            r -= 1
    return total`),
  // Slow and wrong at once.
  s("two-sum", "misread|off_by_one|initial_value", `
class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        for (int i = 0; i < nums.size(); i++)
            for (int j = 0; j < nums.size(); j++)
                if (nums[i] + nums[j] == target) return {i, j};
        return {};
    }
};`, "cpp"),
  s("3sum", "duplicates", `
def threeSum(nums):
    out = []
    n = len(nums)
    for i in range(n):
        for j in range(i + 1, n):
            for k in range(j + 1, n):
                if nums[i] + nums[j] + nums[k] == 0:
                    out.append([nums[i], nums[j], nums[k]])
    return out`),
  s("best-time-to-buy-and-sell-stock", "initial_value|misread|return_value|number_range", `
def maxProfit(prices):
    best = float('-inf')
    for i in range(len(prices)):
        for j in range(i + 1, len(prices)):
            best = max(best, prices[j] - prices[i])
    return best`),
  s("longest-substring-without-repeating-characters", "off_by_one", `
def lengthOfLongestSubstring(s):
    best = 0
    for i in range(len(s)):
        for j in range(i + 1, len(s)):
            if len(set(s[i:j])) == j - i:
                best = max(best, j - i)
    return best`),
  s("trapping-rain-water", "number_range|update_order|off_by_one", `
def trap(height):
    total = 0
    for i in range(1, len(height) - 1):
        total += min(max(height[:i]), max(height[i + 1:])) - height[i]
    return total`),
  s("coin-change", "return_value", `
def coinChange(coins, amount):
    if amount == 0:
        return 0
    best = float('inf')
    for c in coins:
        if c <= amount:
            best = min(best, 1 + coinChange(coins, amount - c))
    return best`),
];
