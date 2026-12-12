# H000024 Trust Game

HTML/browser preview of the investor-side Trust Game built with `psyflow-web`.
Partner-condition scheduling (`high/medium/low trust`), invest/keep/timeout decision logic, and cumulative earnings are aligned to local `T000024-trust-game`, including three blocks of 24 trials.

## Layout

- `main.ts`: task orchestration
- `config/config.yaml`: declarative config
- `src/controller.ts`: partner scheduler and payoff tracker
- `src/run_trial.ts`: trial logic
- `src/utils.ts`: condition parsing and summary helpers

## Run

Run these commands in the adjacent `psyflow-web` checkout. The local audit used `psyflow-web-ui-release`.

```powershell
npm install
npm run dev
```

Open the task in a browser.

```text
http://127.0.0.1:4173/?task=H000024-trust-game
```

### Interpretation and reproducibility (2026-12-12)

Participants see simulated high, medium or low return partners. These cues explicitly signal partner tendencies. Investment rates reflect responses to cued returns and should not be interpreted as pure interpersonal trust. The fixed endowment is 10 points. After multiplication by 3, returns center on 18, 12 or 6 points. Human sessions add uniform noise of ±1.5 before rounding. Short test profiles disable noise.

The session shuffle uses seed 24024. An independent return stream uses 24025 and consumes one draw per formal trial, including keeps and omissions. This changes historical noisy outcomes. Every block includes eight trials per partner (three in testing). trial_index is zero-based and planned_trial_index is one-based within each block. Filter by subject_id and run_mode before analysis. Timeout preserves 10 points with no investment, empty choice_rt and both trusted and kept false. Investment rates exclude timeouts and display — for all-missing blocks. Mock markers 20–22, 23–25 and 30–32 encode cue, fixation and decision by partner. Response, timeout, confirmation, outcome and ITI use 50, 51, 52, 53 and 60. Voice is disabled. This browser task uses text instructions.
