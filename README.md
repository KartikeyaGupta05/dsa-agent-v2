# ⚡ DSA Agent

A personal desktop app (Electron + Node.js) that automates publishing LeetCode solutions to your GitHub repo.

---

## What it does

1. You paste a LeetCode problem URL.
2. The app fetches problem details (title, difficulty, topics, description).
3. It fetches your **accepted Java submission** from LeetCode (using your session cookie).
4. It generates a high-quality `README.md` using Gemini AI.
5. It saves `README.md` and `<ProblemName>.java` into your `placement_journey/dsa/` repo.
6. It runs `git add / commit / push` automatically.

---

## Setup

### 1. Clone and install

```bash
git clone <your-repo-url> dsa-agent-v2
cd dsa-agent-v2
npm install
```

### 2. Configure settings

Either:

**Option A — `.env` file** (development only):

```bash
cp .env.example .env
# Fill in your values
```

**Option B — In-app settings** (recommended):

Launch the app and click ⚙ Settings. Fill in your credentials there. They are stored persistently using `electron-store`.

### Required settings

| Setting | Description |
|---|---|
| Gemini API Key | Get from https://aistudio.google.com/app/apikey |
| Placement Repo Path | Absolute path to your local `placement_journey` repo (e.g. `D:/placement_journey`) |
| LeetCode Session Cookie | From your browser cookies: `LEETCODE_SESSION` |
| LeetCode CSRF Token | From your browser cookies: `csrftoken` (optional but recommended) |

#### How to get LeetCode cookies

1. Log in to [leetcode.com](https://leetcode.com)
2. Open DevTools → Application → Cookies → https://leetcode.com
3. Copy `LEETCODE_SESSION` and `csrftoken` values

---

## Running the app

```bash
npm start         # Development mode (DevTools open)
npm run build     # Build packaged .exe (Windows)
```

---

## Folder structure created in `placement_journey`

```
placement_journey/
└── dsa/
    └── 0001-two-sum/
        ├── README.md
        └── TwoSum.java
```

---

## Two modes

| Mode | When | Input |
|---|---|---|
| **Mode A** (auto) | Default | LeetCode URL only |
| **Mode B** (manual) | If auto-fetch fails | LeetCode URL + local `.java` file |

If auto-fetch fails (expired session, network issue), the app tells you to select your local `.java` file and try again.

---

## Tech stack

- Electron 33
- Node.js
- electron-store (persistent settings)
- @google/generative-ai (Gemini)
- axios (HTTP requests to LeetCode)
- dotenv (dev fallback)

---

## Notes

- LeetCode's submission fetch API is unofficial and may change. The logic is isolated in `src/services/leetcodeSubmission.js` for easy debugging/updating.
- The app does not modify your git config — it uses whatever identity is already configured in the repo.
